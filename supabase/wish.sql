-- Tally Wishlist (More → Wishlist). Paste into Supabase → SQL Editor → New query → Run. Safe to run again.
-- Kept apart from the synced items table on purpose: price history is only read when you open the Wishlist,
-- so it never slows down the rest of Tally or travels to your phone with every sync.

-- One row per store link (an Amazon product, a page on another store). Links of the same thing share "item".
create table if not exists public.wish_links (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,                  -- amz:ae:B0B45DJ5RQ, or the cleaned address for other stores
  item text not null,                -- the group it belongs to (its own id when on its own)
  url text not null,
  store text,
  name text,
  img text,
  currency text,
  price numeric,                     -- latest price (null = unavailable)
  in_stock boolean,
  checked_at timestamptz,            -- last time Tally read it
  low numeric,                       -- lowest good price seen
  low_at timestamptz,
  err text,                          -- why the last check failed, if it did
  meta jsonb not null default '{}',  -- target, notes, codes, hidden, src (list|manual), lastAlert, off (left the Amazon list)
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Price history: a row when the price or stock changes, plus one a day
create table if not exists public.wish_prices (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  link text not null,
  at timestamptz not null default now(),
  price numeric,
  in_stock boolean,
  suspect boolean not null default false,  -- far below the usual price: kept, but not counted as a low
  src text,
  primary key (user_id, link, at)
);

-- Settings and the hourly checker's bookkeeping (one row per person)
create table if not exists public.wish_config (
  user_id uuid not null default auth.uid() references auth.users on delete cascade primary key,
  data jsonb not null default '{}',  -- lists, telegram {token, chat}, rules, storeCodes, runner, lastRun, groupsNo
  updated_at timestamptz not null default now()
);

alter table public.wish_links enable row level security;
alter table public.wish_prices enable row level security;
alter table public.wish_config enable row level security;
drop policy if exists "own rows" on public.wish_links;
drop policy if exists "own rows" on public.wish_prices;
drop policy if exists "own rows" on public.wish_config;
create policy "own rows" on public.wish_links for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows" on public.wish_prices for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows" on public.wish_config for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on table public.wish_links, public.wish_prices, public.wish_config to authenticated;
