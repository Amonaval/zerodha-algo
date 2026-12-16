-- M2 candidate, not an applied migration. Existing holdings/watchlist unchanged.
-- Review isolated RLS evidence before generating an approved CLI migration.
begin;
create table public.es_profile_preferences (
  user_id uuid primary key references auth.users(id) on delete restrict,
  display_name text not null check (char_length(display_name) between 1 and 60 and display_name=btrim(display_name) and display_name !~ '[[:cntrl:]]'),
  risk_level text not null check (risk_level in ('CONSERVATIVE','MODERATE','AGGRESSIVE')),
  capital numeric not null check (capital>0 and capital<=100000000 and scale(capital)<=4),
  revision uuid not null default gen_random_uuid()
);
create table public.es_paper_trades (
  user_id uuid not null references auth.users(id) on delete restrict,
  id uuid not null,
  slot smallint not null check (slot between 1 and 100),
  symbol text not null check (symbol ~ '^[A-Z0-9&-]{1,20}$'),
  quantity numeric not null check (quantity>0 and quantity<=100000000 and scale(quantity)<=4),
  entry_price numeric not null check (entry_price>0 and entry_price<=100000000 and scale(entry_price)<=4),
  exit_price numeric check (exit_price>0 and exit_price<=100000000 and scale(exit_price)<=4),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  revision uuid not null default gen_random_uuid(),
  primary key(user_id,id),
  unique(user_id,slot),
  check ((closed_at is null)=(exit_price is null)),
  check (closed_at is null or closed_at>=opened_at)
);
alter table public.es_profile_preferences enable row level security;
alter table public.es_profile_preferences force row level security;
alter table public.es_paper_trades enable row level security;
alter table public.es_paper_trades force row level security;
revoke all on public.es_profile_preferences,public.es_paper_trades from public,anon,authenticated,service_role;
grant select,insert,update on public.es_profile_preferences to authenticated;
grant select,insert on public.es_paper_trades to authenticated;
grant update(exit_price,closed_at,revision) on public.es_paper_trades to authenticated;
create policy preferences_owner on public.es_profile_preferences for all to authenticated
  using ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false')
  with check ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false');
create policy paper_select on public.es_paper_trades for select to authenticated
  using ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false');
create policy paper_insert on public.es_paper_trades for insert to authenticated
  with check ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false' and closed_at is null and exit_price is null);
create policy paper_close on public.es_paper_trades for update to authenticated
  using ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false' and closed_at is null)
  with check ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false' and closed_at is not null and exit_price is not null);
commit;
