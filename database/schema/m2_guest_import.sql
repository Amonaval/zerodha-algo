-- Additive M2 candidate; do not apply to cloud without approval.
-- Depends on mu02_workspace.sql, m2_personal.sql and m2_virtual.sql.
begin;
create table public.es_guest_import_receipts(
  user_id uuid primary key references auth.users(id) on delete restrict,
  digest text not null check(digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
alter table public.es_guest_import_receipts enable row level security;
alter table public.es_guest_import_receipts force row level security;
revoke all on public.es_guest_import_receipts from public,anon,authenticated,service_role;
grant select,insert on public.es_guest_import_receipts to authenticated;
create policy guest_import_owner on public.es_guest_import_receipts for all to authenticated
  using ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false')
  with check ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false');

-- Invoker only. No privileged token, no caller-supplied owner, no overwrite.
-- A single initial transfer per account. A repeated digest is a receipt lookup.
-- Existing row constraints and owner policies remain authoritative. The receipt
-- and all data inserts/close operations succeed or roll back together.
create function public.es_guest_import(p_payload jsonb,p_digest text,p_confirm boolean)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare owner_id uuid:=auth.uid(); existing_digest text; item jsonb; n integer;
begin
  if owner_id is null or (auth.jwt()->>'is_anonymous') is distinct from 'false' then
    raise insufficient_privilege using message='verified account required';
  end if;
  if p_confirm is null or p_digest is null or p_digest !~ '^[0-9a-f]{64}$' or
    p_payload is null or octet_length(p_payload::text)>160000 or
    jsonb_typeof(p_payload) is distinct from 'object' then
    raise invalid_parameter_value using message='invalid import';
  end if;
  if (select count(*) from jsonb_object_keys(p_payload))<>7 or
    not (p_payload ?& array['version','name','watchlist','holdings','preferences','paper','virtual']) or
    p_payload->>'version' is distinct from '3' or
    jsonb_typeof(p_payload->'watchlist') is distinct from 'array' or
    jsonb_typeof(p_payload->'holdings') is distinct from 'array' or
    jsonb_typeof(p_payload->'paper') is distinct from 'array' or
    jsonb_typeof(p_payload->'virtual') is distinct from 'array' or
    jsonb_typeof(p_payload->'preferences') not in ('object','null') then
    raise invalid_parameter_value using message='invalid import';
  end if;
  if jsonb_array_length(p_payload->'watchlist')>25 or jsonb_array_length(p_payload->'holdings')>100 or
     jsonb_array_length(p_payload->'paper')>100 or jsonb_array_length(p_payload->'virtual')>10 or
     (jsonb_array_length(p_payload->'watchlist')+jsonb_array_length(p_payload->'holdings')+
     jsonb_array_length(p_payload->'paper')+jsonb_array_length(p_payload->'virtual')=0 and p_payload->'preferences'='null'::jsonb) then
    raise invalid_parameter_value using message='invalid import capacity';
  end if;
  -- Serialize concurrent transfers for the same owner only; normal CRUD still
  -- uses existing PK/slot constraints. No UPDATE/DELETE of pre-existing data.
  if p_confirm then perform pg_advisory_xact_lock(hashtextextended(owner_id::text,0)); end if;
  select digest into existing_digest from public.es_guest_import_receipts where user_id=owner_id;
  if found then
    return jsonb_build_object('state',case when existing_digest=p_digest then 'already_imported' else 'conflict' end);
  end if;
  if exists(select 1 from public.es_holdings where user_id=owner_id) or
     exists(select 1 from public.es_watchlist where user_id=owner_id) or
     exists(select 1 from public.es_profile_preferences where user_id=owner_id) or
     exists(select 1 from public.es_paper_trades where user_id=owner_id) or
     exists(select 1 from public.es_virtual_portfolios where user_id=owner_id) then
    return jsonb_build_object('state','conflict');
  end if;
  if not p_confirm then return jsonb_build_object('state','ready'); end if;

  insert into public.es_guest_import_receipts(user_id,digest) values(owner_id,p_digest);
  insert into public.es_watchlist(user_id,symbol,slot)
    select owner_id,value->>'symbol',ordinality::smallint from jsonb_array_elements(p_payload->'watchlist') with ordinality;
  insert into public.es_holdings(user_id,symbol,slot,quantity,avg_price,source)
    select owner_id,value->>'symbol',ordinality::smallint,(value->>'quantity')::numeric,(value->>'avgPrice')::numeric,'manual'
    from jsonb_array_elements(p_payload->'holdings') with ordinality;
  if p_payload->'preferences'<>'null'::jsonb then
    item:=p_payload->'preferences';
    insert into public.es_profile_preferences(user_id,display_name,risk_level,capital)
      values(owner_id,item->>'displayName',item->>'riskLevel',(item->>'capital')::numeric);
  end if;
  n:=0;
  for item in select value from jsonb_array_elements(p_payload->'paper') loop
    n:=n+1;
    if (item->>'closedAt' is null)<>(item->>'exitPrice' is null) then
      raise invalid_parameter_value using message='invalid paper close';
    end if;
    insert into public.es_paper_trades(user_id,id,slot,symbol,quantity,entry_price,opened_at)
      values(owner_id,(item->>'id')::uuid,n,item->>'symbol',(item->>'quantity')::numeric,(item->>'entryPrice')::numeric,(item->>'openedAt')::timestamptz);
    if item->>'closedAt' is not null then
      update public.es_paper_trades set closed_at=(item->>'closedAt')::timestamptz,exit_price=(item->>'exitPrice')::numeric
        where user_id=owner_id and id=(item->>'id')::uuid;
      if not found then raise check_violation using message='paper close failed'; end if;
    end if;
  end loop;
  insert into public.es_virtual_portfolios(user_id,id,slot,name,positions,observations)
    select owner_id,(value->>'id')::uuid,ordinality::smallint,value->>'name',value->'positions',value->'observations'
    from jsonb_array_elements(p_payload->'virtual') with ordinality;
  return jsonb_build_object('state','imported');
end $$;
revoke all on function public.es_guest_import(jsonb,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.es_guest_import(jsonb,text,boolean) to authenticated;
commit;
