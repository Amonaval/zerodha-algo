-- MU02B schema candidate. NOT an applied Supabase migration.
-- Generate the versioned migration with the Supabase CLI after isolated review.
-- Do not run on an existing project or live database without approval.
begin;
create table public.es_holdings (
  user_id uuid not null references auth.users(id) on delete restrict,
  mode text not null default 'live' check (mode = 'live'),
  exchange text not null default 'NSE' check (exchange = 'NSE'),
  symbol text not null check (symbol ~ '^[A-Z0-9&-]{1,20}$'),
  slot smallint not null check (slot between 1 and 100),
  quantity numeric not null check (quantity > 0 and quantity <= 100000000 and scale(quantity) <= 4),
  avg_price numeric not null check (avg_price > 0 and avg_price <= 100000000 and scale(avg_price) <= 4),
  source text not null check (source in ('manual', 'csv')),
  revision uuid not null default gen_random_uuid(),
  primary key (user_id, mode, exchange, symbol),
  unique (user_id, mode, slot)
);
create table public.es_watchlist (
  user_id uuid not null references auth.users(id) on delete restrict,
  mode text not null default 'live' check (mode = 'live'),
  exchange text not null default 'NSE' check (exchange = 'NSE'),
  symbol text not null check (symbol ~ '^[A-Z0-9&-]{1,20} not null default gen_random_uuid(),
  primary key (user_id, mode, exchange, symbol),
  unique (user_id, mode, slot)
);
alter table public.es_holdings enable row level security;
alter table public.es_watchlist enable row level security;
alter table public.es_holdings force row level security;
alter table public.es_watchlist force row level security;
revoke all on public.es_holdings, public.es_watchlist from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.es_holdings, public.es_watchlist to authenticated;
create policy holdings_owner on public.es_holdings for all to authenticated
  using ((select auth.uid()) = user_id and (select auth.jwt()->>'is_anonymous') = 'false')
  with check ((select auth.uid()) = user_id and (select auth.jwt()->>'is_anonymous') = 'false');
create policy watchlist_owner on public.es_watchlist for all to authenticated
  using ((select auth.uid()) = user_id and (select auth.jwt()->>'is_anonymous') = 'false')
  with check ((select auth.uid()) = user_id and (select auth.jwt()->>'is_anonymous') = 'false');
commit;
),
  slot smallint not null check (slot between 1 and 25),
  revision uuid not null default gen_random_uuid(),
  primary key (user_id, mode, exchange, symbol),
  unique (user_id, mode, slot)
);
alter table public.es_holdings enable row level security;
alter table public.es_watchlist enable row level security;
alter table public.es_holdings force row level security;
alter table public.es_watchlist force row level security;
revoke all on public.es_holdings, public.es_watchlist from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.es_holdings, public.es_watchlist to authenticated;
create policy holdings_owner on public.es_holdings for all to authenticated
  using ((select auth.uid()) = user_id and (select auth.jwt()->>'is_anonymous') = 'false')
  with check ((select auth.uid()) = user_id and (select auth.jwt()->>'is_anonymous') = 'false');
create policy watchlist_owner on public.es_watchlist for all to authenticated
  using ((select auth.uid()) = user_id and (select auth.jwt()->>'is_anonymous') = 'false')
  with check ((select auth.uid()) = user_id and (select auth.jwt()->>'is_anonymous') = 'false');
commit;
