-- Additive candidate. Requires m2_guest_import.sql; never apply to cloud without approval.
begin;
create function public.es_saved_rule_valid(v jsonb)
returns boolean language plpgsql immutable strict security invoker set search_path=pg_catalog as $$
declare k text; c text; x text; lim numeric;
begin
  if jsonb_typeof(v)<>'object' then return false; end if;
  k:=v->>'kind';c:=v->>'condition';
  if coalesce(k,'') not in ('alert','strategy') then return false; end if;
  if not (v ?& array['id','kind','name','symbol','exchange','condition','threshold']) then return false; end if;
  if (select count(*) from jsonb_object_keys(v))<>(case when k='alert' then 8 else 10 end) then return false; end if;
  foreach x in array array['id','kind','name','symbol','exchange','condition','threshold'] loop
    if jsonb_typeof(v->x) is distinct from 'string' then return false; end if;
  end loop;
  if v->>'id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or
     char_length(v->>'name') not between 1 and 60 or v->>'name'<>btrim(v->>'name') or v->>'name' ~ '[[:cntrl:]]' or
     v->>'symbol' !~ '^[A-Z0-9&-]{1,20}$' or v->>'exchange' not in ('NSE','BSE') then return false; end if;
  if c not in ('price_above','price_below','volume_spike','buyer_imbalance','rsi_above','rsi_below') or (k='alert' and c in ('rsi_above','rsi_below')) then return false; end if;
  lim:=case when c in ('buyer_imbalance','rsi_above','rsi_below') then 100 else 100000000 end;
  x:=v->>'threshold';
  if x !~ '^(0|[1-9][0-9]{0,8})([.][0-9]{1,4})?$' then return false; end if;
  if x::numeric<=0 or x::numeric>lim or (c='volume_spike' and x !~ '^[1-9][0-9]{0,8}$') then return false; end if;
  if k='alert' then return jsonb_typeof(v->'enabled') is not distinct from 'boolean'; end if;
  foreach x in array array['quantity','stopLoss','takeProfit'] loop
    if jsonb_typeof(v->x) is distinct from 'string' or v->>x !~ '^(0|[1-9][0-9]{0,8})([.][0-9]{1,4})?$' then return false; end if;
    lim:=case when x='quantity' then 100000000 else 100 end;
    if (v->>x)::numeric<=0 or (v->>x)::numeric>lim then return false; end if;
  end loop;
  return true;
end $$;
revoke all on function public.es_saved_rule_valid(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.es_saved_rule_valid(jsonb) to authenticated;
create table public.es_saved_rules(
  user_id uuid not null references auth.users(id) on delete restrict,
  id uuid not null,
  kind text not null check(kind in ('alert','strategy')),
  slot smallint not null check(slot between 1 and 20),
  definition jsonb not null check(octet_length(definition::text)<=2048) check(public.es_saved_rule_valid(definition)),
  revision uuid not null default gen_random_uuid(),
  primary key(user_id,id),unique(user_id,kind,slot),
  check(definition->>'id'=id::text and definition->>'kind'=kind)
);
alter table public.es_saved_rules enable row level security;
alter table public.es_saved_rules force row level security;
revoke all on public.es_saved_rules from public,anon,authenticated,service_role;
grant select,insert,delete on public.es_saved_rules to authenticated;
grant update(definition,revision) on public.es_saved_rules to authenticated;
create policy saved_rule_owner on public.es_saved_rules for all to authenticated
  using ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false')
  with check ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false');
create or replace function public.es_guest_import(p_payload jsonb,p_digest text,p_confirm boolean)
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
  if (select count(*) from jsonb_object_keys(p_payload))<>(case when p_payload->>'version'='4' then 8 else 7 end) or
    not (p_payload ?& array['version','name','watchlist','holdings','preferences','paper','virtual']) or
    coalesce(p_payload->>'version','') not in ('3','4') or
    (p_payload->>'version'='4' and jsonb_typeof(p_payload->'rules') is distinct from 'array') or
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
     jsonb_array_length(p_payload->'paper')+jsonb_array_length(p_payload->'virtual')=0 and p_payload->'preferences'='null'::jsonb and coalesce(jsonb_array_length(p_payload->'rules'),0)=0) then
    raise invalid_parameter_value using message='invalid import capacity';
  end if;
  if p_payload->>'version'='4' then
    if jsonb_array_length(p_payload->'rules')>40 or
       (select count(distinct value->>'id') from jsonb_array_elements(p_payload->'rules'))<>jsonb_array_length(p_payload->'rules') or
       exists(select 1 from jsonb_array_elements(p_payload->'rules') where not public.es_saved_rule_valid(value)) or
       exists(select 1 from jsonb_array_elements(p_payload->'rules') group by value->>'kind' having count(*)>20) then
       raise invalid_parameter_value using message='invalid saved rules';
    end if;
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
     exists(select 1 from public.es_virtual_portfolios where user_id=owner_id) or
     exists(select 1 from public.es_saved_rules where user_id=owner_id) then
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
  if p_payload->>'version'='4' then
    insert into public.es_saved_rules(user_id,id,kind,slot,definition)
      select owner_id,(value->>'id')::uuid,value->>'kind',(row_number() over(partition by value->>'kind' order by value->>'id'))::smallint,value
      from jsonb_array_elements(p_payload->'rules');
  end if;
  return jsonb_build_object('state','imported');
end $$;
revoke all on function public.es_guest_import(jsonb,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.es_guest_import(jsonb,text,boolean) to authenticated;
commit;
