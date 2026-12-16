-- Additive M2 candidate; not a cloud migration. Keep actual holdings separate.
begin;
-- Pure validation only, no data access, no elevated privileges.
create function public.es_virtual_valid(positions jsonb, observations jsonb)
returns boolean language plpgsql immutable strict security invoker set search_path = pg_catalog as $$
declare row jsonb; d text; q text; p text;
begin
  if jsonb_typeof(positions)<>'array' or jsonb_typeof(observations)<>'array' then return false; end if;
  if jsonb_array_length(positions)>25 or jsonb_array_length(observations)>60 then return false; end if;
  for row in select value from jsonb_array_elements(positions) loop
    if jsonb_typeof(row)<>'object' then return false; end if;
    if (select count(*) from jsonb_object_keys(row))<>3 or not (row ?& array['symbol','quantity','avgPrice']) then return false; end if;
    if jsonb_typeof(row->'symbol')<>'string' or jsonb_typeof(row->'quantity')<>'string' or jsonb_typeof(row->'avgPrice')<>'string' then return false; end if;
    q:=row->>'quantity';p:=row->>'avgPrice';
    if row->>'symbol' !~ '^[A-Z0-9&-]{1,20}$' or q !~ '^(0|[1-9][0-9]{0,8})([.][0-9]{1,4})?$' or p !~ '^(0|[1-9][0-9]{0,8})([.][0-9]{1,4})?$' then return false; end if;
    if q::numeric<=0 or q::numeric>100000000 or p::numeric<=0 or p::numeric>100000000 then return false; end if;
  end loop;
  if (select count(distinct value->>'symbol') from jsonb_array_elements(positions))<>jsonb_array_length(positions) then return false; end if;
  for row in select value from jsonb_array_elements(observations) loop
    if jsonb_typeof(row)<>'object' then return false; end if;
    if (select count(*) from jsonb_object_keys(row))<>2 or not (row ?& array['date','value']) then return false; end if;
    if jsonb_typeof(row->'date')<>'string' or jsonb_typeof(row->'value')<>'string' then return false; end if;
    d:=row->>'date';p:=row->>'value';
    if d !~ '^(19|20)[0-9]{2}-[0-9]{2}-[0-9]{2}$' or p !~ '^(0|[1-9][0-9]{0,8})([.][0-9]{1,4})?$' then return false; end if;
    if p::numeric<=0 or p::numeric>100000000 then return false; end if;
    begin
      perform make_date(substring(d,1,4)::int,substring(d,6,2)::int,substring(d,9,2)::int);
    exception when datetime_field_overflow then return false; end;
  end loop;
  return (select count(distinct value->>'date') from jsonb_array_elements(observations))=jsonb_array_length(observations);
end $$;
revoke all on function public.es_virtual_valid(jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.es_virtual_valid(jsonb,jsonb) to authenticated;
create table public.es_virtual_portfolios(
  user_id uuid not null references auth.users(id) on delete restrict,
  id uuid not null,
  slot smallint not null check(slot between 1 and 10),
  name text not null check(char_length(name) between 1 and 60 and name=btrim(name) and name !~ '[[:cntrl:]]'),
  positions jsonb not null default '[]',
  observations jsonb not null default '[]',
  revision uuid not null default gen_random_uuid(),
  primary key(user_id,id),
  unique(user_id,slot),
  check(octet_length(positions::text)+octet_length(observations::text)<=16000),
  check(public.es_virtual_valid(positions,observations))
);
alter table public.es_virtual_portfolios enable row level security;
alter table public.es_virtual_portfolios force row level security;
revoke all on public.es_virtual_portfolios from public,anon,authenticated,service_role;
grant select,insert,delete on public.es_virtual_portfolios to authenticated;
grant update(name,positions,observations,revision) on public.es_virtual_portfolios to authenticated;
create policy virtual_owner on public.es_virtual_portfolios for all to authenticated
  using ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false')
  with check ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false');
commit;
