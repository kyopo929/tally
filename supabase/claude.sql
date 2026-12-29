-- Claude connector (tasks and calendar only). Paste into Supabase → SQL Editor → New query → Run (once).
-- Claude talks to /api/mcp with your private key; these two functions are all that key can reach.
-- They only ever return or change plain tasks and calendar events. Payments, Spending, texts, notes, documents,
-- the journal, staff, insurance, vacation and shifts are never returned, and can't be written to.

-- One key per person. Only its SHA-256 is kept, so the key can't be read back from the database.
create table if not exists public.claude_keys (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  hash text not null unique,
  tz text not null default 'UTC',
  created_at timestamptz not null default now()
);
alter table public.claude_keys enable row level security;
drop policy if exists "own claude key" on public.claude_keys;
create policy "own claude key" on public.claude_keys
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
grant select, insert, update, delete on table public.claude_keys to authenticated;

-- Saxoboom Helper (the Android character) has a key of its own with the same limits, so either can be disconnected alone.
create table if not exists public.saxo_keys (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  hash text not null unique,
  tz text not null default 'UTC',
  created_at timestamptz not null default now()
);
alter table public.saxo_keys enable row level security;
drop policy if exists "own saxo key" on public.saxo_keys;
create policy "own saxo key" on public.saxo_keys
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
grant select, insert, update, delete on table public.saxo_keys to authenticated;

-- Whose key is it? Only the functions below can ask.
create or replace function public.claude_who(p_key text) returns table (user_id uuid, tz text)
language sql security definer set search_path = public stable as $$
  with k as (select encode(sha256(convert_to(p_key, 'UTF8')), 'hex') as h)
  select c.user_id, c.tz from public.claude_keys c, k where c.hash = k.h
  union all
  select s.user_id, s.tz from public.saxo_keys s, k where s.hash = k.h
  limit 1;
$$;
revoke all on function public.claude_who(text) from public, anon, authenticated;

-- A plain task or event. Everything else in Tally has another type, or is locked.
create or replace function public.claude_plain(d jsonb) returns boolean
language sql immutable as $$
  select d is not null and coalesce(d->>'type', '') in ('', 'event') and coalesce(d->>'locked', 'false') <> 'true';
$$;
-- Tasks made from a person's page under Staff or Insurance: they carry staff names and visa or policy dates.
create or replace function public.claude_staff(d jsonb) returns boolean
language sql immutable as $$
  select coalesce(d->>'sdFor', '') <> '' or coalesce(d->>'insFor', '') <> '';
$$;
revoke all on function public.claude_plain(jsonb) from public, anon, authenticated;
revoke all on function public.claude_staff(jsonb) from public, anon, authenticated;

-- Open tasks and events, and ones finished or deleted in the last 60 days. Null when the key is wrong.
create or replace function public.claude_read(p_key text) returns jsonb
language plpgsql security definer set search_path = public stable as $$
declare
  u uuid; z text;
  cut bigint := (extract(epoch from now() - interval '60 days') * 1000)::bigint;
begin
  if p_key is null or length(p_key) < 32 then return null; end if;
  select w.user_id, w.tz into u, z from public.claude_who(p_key) w;
  if u is null then return null; end if;
  return jsonb_build_object(
    'tz', z,
    'lists', coalesce((select jsonb_agg(jsonb_build_object('id', i.data->>'id', 'name', i.data->>'name'))
       from public.items i where i.user_id = u and i.kind = 'list' and not i.deleted and i.data->>'deletedAt' is null), '[]'::jsonb),
    'hidden', (select count(*) from public.items i where i.user_id = u and i.kind = 'task' and not i.deleted
       and public.claude_plain(i.data) and public.claude_staff(i.data)
       and i.data->>'deletedAt' is null and coalesce(i.data->>'done', 'false') <> 'true'),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
         'v', (extract(epoch from i.server_updated) * 1000000)::bigint::text,
         'files', case when jsonb_typeof(i.data->'attachments') = 'array' then jsonb_array_length(i.data->'attachments') else 0 end,
         'data', i.data - 'attachments'))
       from public.items i where i.user_id = u and i.kind = 'task' and not i.deleted
         and public.claude_plain(i.data) and not public.claude_staff(i.data)
         and (coalesce(i.data->>'done', 'false') <> 'true' or coalesce((i.data->>'doneAt')::numeric, 0) > cut)
         and (i.data->>'deletedAt' is null or (i.data->>'deletedAt')::numeric > cut)), '[]'::jsonb)
  );
end $$;
revoke all on function public.claude_read(text) from public;
grant execute on function public.claude_read(text) to anon, authenticated;

-- Saves one task or event. p_v null = a new one; otherwise the version that was read, so a change made on your phone
-- or computer in the meantime is never overwritten. p_set = fields to change, p_unset = fields to remove.
-- Returns 'ok', 'changed' (it moved on since), or 'missing'. Nothing is ever removed for good: deleting sets
-- deletedAt, which puts it in Recently deleted.
create or replace function public.claude_save(p_key text, p_id text, p_v text, p_set jsonb, p_unset text[]) returns text
language plpgsql security definer set search_path = public as $$
declare
  u uuid; cur public.items%rowtype;
  can text[] := array['title','listId','sectionId','due','end','time','recur','reminder','remRule','start','myDay','done','doneAt','notes','steps',
                      'deletedAt','deletedWithList','completions','recurBase','updatedAt','off','skip','color'];
  mk text[] := array['id','type','createdAt','priority','projectId','since'];
  s jsonb := coalesce(p_set, '{}'::jsonb); d text[] := coalesce(p_unset, '{}'::text[]);
begin
  if p_key is null or length(p_key) < 32 then raise exception 'not allowed'; end if;
  select w.user_id into u from public.claude_who(p_key) w;
  if u is null then raise exception 'not allowed'; end if;
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]{4,64}$' then raise exception 'bad id'; end if;
  if jsonb_typeof(s) <> 'object' or length(s::text) > 100000 then raise exception 'bad item'; end if;
  if not (d <@ can) then raise exception 'field not allowed'; end if;
  if p_v is null then
    if exists (select 1 from jsonb_object_keys(s) k where not (k = any (can || mk))) then raise exception 'field not allowed'; end if;
    if coalesce(s->>'id', '') <> p_id or not public.claude_plain(s) then raise exception 'bad item'; end if;
    insert into public.items (user_id, id, kind, data, deleted) values (u, 'task:' || p_id, 'task', s, false)
    on conflict (user_id, id) do nothing;
    return case when found then 'ok' else 'changed' end;
  end if;
  if exists (select 1 from jsonb_object_keys(s) k where not (k = any (can))) then raise exception 'field not allowed'; end if;
  select * into cur from public.items where user_id = u and id = 'task:' || p_id and kind = 'task' for update;
  if not found or cur.deleted or not public.claude_plain(cur.data) or public.claude_staff(cur.data) then return 'missing'; end if;
  if (extract(epoch from cur.server_updated) * 1000000)::bigint::text <> p_v then return 'changed'; end if;
  update public.items set data = (cur.data - d) || s where user_id = u and id = cur.id;
  return 'ok';
end $$;
revoke all on function public.claude_save(text, text, text, jsonb, text[]) from public;
grant execute on function public.claude_save(text, text, text, jsonb, text[]) to anon, authenticated;
