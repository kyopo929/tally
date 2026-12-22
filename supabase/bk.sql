-- BK Orders (More → Work → BK Orders): order tracking for the BK spares. Safe to run again.
-- Moved in from the separate BK Tracker (Dec 2026). Kept apart from the synced items table: it is only read when
-- you open BK Orders, so it never slows down the rest of Tally. Every row belongs to one account (user_id).

create table if not exists public.bk_parts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  description text not null,
  notes text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.bk_part_numbers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  part_id uuid not null references public.bk_parts on delete cascade,
  number text not null,
  label text,                      -- "new" (WET's), "old", "client", or blank
  is_main boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.bk_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  client text not null default '',
  quote_ref text,
  quote_sent date,
  po_number text,
  wet_so text,                     -- WET sales order number (shipping's reference)
  po_date date,
  expected_date date,
  closed boolean not null default false,   -- closed early (the rest is cancelled)
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.bk_order_lines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  order_id uuid not null references public.bk_orders on delete cascade,
  part_id uuid not null references public.bk_parts on delete restrict,
  ordered_as text,                 -- the number the client used on the PO
  qty numeric not null check (qty >= 0),
  shipped_before numeric not null default 0 check (shipped_before >= 0),  -- shipped before tracking began
  unit_price numeric,
  urgent boolean not null default false,
  expected_date date,
  cancelled boolean not null default false,
  staged_qty numeric,              -- shipping has this many staged, ready to ship
  staged_date date,
  notes text,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.bk_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  dn_number text not null,
  order_id uuid references public.bk_orders on delete set null,
  ship_date date,
  received_date date,
  tracking text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.bk_delivery_lines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  delivery_id uuid not null references public.bk_deliveries on delete cascade,
  order_line_id uuid references public.bk_order_lines on delete set null,
  part_id uuid not null references public.bk_parts on delete restrict,
  shipped_as text,                 -- the number the company shipped under
  qty numeric not null check (qty >= 0),   -- good quantity received; counts against the order line
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.bk_issues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  delivery_id uuid references public.bk_deliveries on delete cascade,
  order_line_id uuid references public.bk_order_lines on delete set null,
  part_id uuid references public.bk_parts on delete set null,
  kind text not null default 'Short',      -- Short | Wrong item | Damaged | Warranty claim | Other
  qty numeric,
  description text,
  status text not null default 'Open',
  resolved_date date,
  claim_ref text,                  -- claim / RMA number
  failed_date date,                -- when the part failed in service
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.bk_invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  invoice_no text not null,
  order_id uuid references public.bk_orders on delete set null,
  delivery_id uuid references public.bk_deliveries on delete set null,
  invoice_date date,
  amount numeric,
  currency text not null default 'AED',
  paid boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.bk_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  url text,
  doc_type text not null default 'Other',  -- PO | Quote | Delivery note | Invoice | Photo | Other
  order_id uuid references public.bk_orders on delete cascade,
  delivery_id uuid references public.bk_deliveries on delete set null,
  invoice_id uuid references public.bk_invoices on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.bk_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  order_line_id uuid references public.bk_order_lines on delete cascade,
  part_id uuid references public.bk_parts on delete cascade,
  body text not null,
  who text default (auth.jwt() ->> 'email'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.bk_history (
  id bigint generated by default as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  at timestamptz not null default now(),
  who text default (auth.jwt() ->> 'email'),
  tbl text not null,                -- without the bk_ in front
  row_id uuid,
  action text not null,
  old jsonb,
  new jsonb
);
create unique index if not exists bk_part_numbers_number on public.bk_part_numbers (user_id, lower(number));
create unique index if not exists bk_orders_po on public.bk_orders (user_id, lower(po_number)) where po_number is not null and po_number <> '';
-- Dec 2026: following up. What came instead, how it was fixed, when you last asked; and delivery dates to chase
alter table public.bk_issues
  add column if not exists came_as text,         -- the wrong part that came
  add column if not exists fixed_how text,       -- Replaced | Credited | Kept
  add column if not exists wrong_back text,      -- the parts that came: To send back | Sent back | Keeping them
  add column if not exists chased_date date,
  add column if not exists chased_count integer;
alter table public.bk_order_lines
  add column if not exists first_expected date,  -- the first date given, once it has moved
  add column if not exists asked_date date,      -- when you last asked for a date
  add column if not exists asked_count integer;
create unique index if not exists bk_deliveries_dn on public.bk_deliveries (user_id, lower(dn_number));
create index if not exists bk_part_numbers_part_id on public.bk_part_numbers (part_id);
create index if not exists bk_order_lines_order_id on public.bk_order_lines (order_id);
create index if not exists bk_order_lines_part_id on public.bk_order_lines (part_id);
create index if not exists bk_deliveries_order_id on public.bk_deliveries (order_id);
create index if not exists bk_delivery_lines_delivery_id on public.bk_delivery_lines (delivery_id);
create index if not exists bk_delivery_lines_order_line_id on public.bk_delivery_lines (order_line_id);
create index if not exists bk_delivery_lines_part_id on public.bk_delivery_lines (part_id);
create index if not exists bk_issues_delivery_id on public.bk_issues (delivery_id);
create index if not exists bk_issues_order_line_id on public.bk_issues (order_line_id);
create index if not exists bk_issues_part_id on public.bk_issues (part_id);
create index if not exists bk_invoices_order_id on public.bk_invoices (order_id);
create index if not exists bk_invoices_delivery_id on public.bk_invoices (delivery_id);
create index if not exists bk_documents_order_id on public.bk_documents (order_id);
create index if not exists bk_documents_delivery_id on public.bk_documents (delivery_id);
create index if not exists bk_documents_invoice_id on public.bk_documents (invoice_id);
create index if not exists bk_notes_order_line_id on public.bk_notes (order_line_id);
create index if not exists bk_notes_part_id on public.bk_notes (part_id);
create index if not exists bk_history_at on public.bk_history (user_id, at desc);

-- Change history: written by the database on every insert, edit and delete (not while a backup is brought in)
create or replace function public.bk_track() returns trigger
language plpgsql security definer set search_path = '' as $$
declare t text := substr(tg_table_name, 4);
begin
  if coalesce(current_setting('bk.importing', true), '') = 'on' then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if to_jsonb(new) - 'updated_at' = to_jsonb(old) - 'updated_at' then return new; end if;
    insert into public.bk_history (user_id, tbl, row_id, action, old, new) values (new.user_id, t, new.id, 'update', to_jsonb(old) - 'user_id', to_jsonb(new) - 'user_id');
    return new;
  elsif tg_op = 'INSERT' then
    insert into public.bk_history (user_id, tbl, row_id, action, new) values (new.user_id, t, new.id, 'insert', to_jsonb(new) - 'user_id');
    return new;
  end if;
  if exists (select 1 from auth.users u where u.id = old.user_id) then
    insert into public.bk_history (user_id, tbl, row_id, action, old) values (old.user_id, t, old.id, 'delete', to_jsonb(old) - 'user_id');
  end if;
  return old;
end $$;
revoke all on function public.bk_track() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['parts','part_numbers','orders','order_lines','deliveries','delivery_lines','issues','invoices','documents','notes'] loop
    execute format('drop trigger if exists bk_before on public.%I', 'bk_' || t);
    execute format('drop trigger if exists bk_after on public.%I', 'bk_' || t);
    execute format('create trigger bk_before before update on public.%I for each row execute function public.bk_track()', 'bk_' || t);
    execute format('create trigger bk_after after insert or delete on public.%I for each row execute function public.bk_track()', 'bk_' || t);
    execute format('alter table public.%I enable row level security', 'bk_' || t);
    execute format('drop policy if exists "own rows" on public.%I', 'bk_' || t);
    execute format('create policy "own rows" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', 'bk_' || t);
    execute format('revoke all on table public.%I from anon', 'bk_' || t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', 'bk_' || t);
  end loop;
end $$;
alter table public.bk_history enable row level security;
drop policy if exists "own rows" on public.bk_history;
create policy "own rows" on public.bk_history for select to authenticated using ((select auth.uid()) = user_id);
revoke all on table public.bk_history from anon, authenticated;
grant select on table public.bk_history to authenticated;

-- Merge two parts into one (keeps every number, order and delivery line, note and claim)
create or replace function public.bk_merge_parts(keep uuid, absorb uuid) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if keep = absorb then raise exception 'Pick two different parts'; end if;
  update public.bk_part_numbers set part_id = keep, is_main = false where part_id = absorb;
  update public.bk_order_lines set part_id = keep where part_id = absorb;
  update public.bk_delivery_lines set part_id = keep where part_id = absorb;
  update public.bk_notes set part_id = keep where part_id = absorb;
  update public.bk_issues set part_id = keep where part_id = absorb;
  update public.bk_parts set notes = nullif(concat_ws(E'\n', (select notes from public.bk_parts where id = keep), (select notes from public.bk_parts where id = absorb)), '')
    where id = keep;
  delete from public.bk_parts where id = absorb;
end $$;
revoke all on function public.bk_merge_parts(uuid, uuid) from public, anon;
grant execute on function public.bk_merge_parts(uuid, uuid) to authenticated;

-- Bring in a full backup file, all or nothing, only while your BK Orders is empty. Returns how many rows of each came in.
create or replace function public.bk_import(data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t text; n integer; out jsonb := '{}'; busy boolean;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtext('bk_import' || uid::text));
  foreach t in array array['parts','part_numbers','orders','order_lines','deliveries','delivery_lines','issues','invoices','documents','notes'] loop
    execute format('select exists (select 1 from public.%I where user_id = $1)', 'bk_' || t) into busy using uid;
    if busy then raise exception 'BK Orders already has data, so nothing was brought in'; end if;
  end loop;
  perform set_config('bk.importing', 'on', true);
  foreach t in array array['parts','part_numbers','orders','order_lines','deliveries','delivery_lines','issues','invoices','documents','notes'] loop
    execute format('insert into public.%1$I select r.* from jsonb_array_elements(coalesce($1, ''[]''::jsonb)) e, jsonb_populate_record(null::public.%1$I, e || jsonb_build_object(''user_id'', $2)) r', 'bk_' || t)
      using case when jsonb_typeof(data -> t) = 'array' then data -> t end, uid;
    get diagnostics n = row_count; out := out || jsonb_build_object(t, n);
  end loop;
  -- the history made by rows since removed (an emptied tracker) goes, the file's history takes its place
  delete from public.bk_history where user_id = uid;
  insert into public.bk_history (user_id, at, who, tbl, row_id, action, old, new)
    select uid, (e ->> 'at')::timestamptz, e ->> 'who', e ->> 'tbl', (e ->> 'row_id')::uuid, e ->> 'action', nullif(e -> 'old', 'null'), nullif(e -> 'new', 'null')
    from jsonb_array_elements(case when jsonb_typeof(data -> 'history') = 'array' then data -> 'history' else '[]'::jsonb end) e
    order by (e ->> 'at')::timestamptz, (e ->> 'id')::bigint;
  get diagnostics n = row_count;
  perform set_config('bk.importing', '', true);
  return out || jsonb_build_object('history', n);
end $$;
revoke all on function public.bk_import(jsonb) from public, anon;
grant execute on function public.bk_import(jsonb) to authenticated;
