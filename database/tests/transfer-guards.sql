-- Offline experiment for the exact disposable M2 fixture only. NOT a staging
-- migration. Preserve all five frozen source files and their original tests.
begin;
do $$ begin
  if not exists(select 1 from auth.users where id='11111111-1111-4111-8111-111111111111')
    or exists(select 1 from public.es_guest_import_receipts) then
    raise exception 'expected fresh RLS fixture';
  end if;
end $$;

-- Acquire the same transaction lock before the first row is touched by CRUD
-- and before import checks for an empty destination. Only lock the caller.
create function public.es_workspace_write_lock() returns trigger
language plpgsql security invoker set search_path=pg_catalog as $$
begin
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  end if;
  return null;
end $$;
revoke all on function public.es_workspace_write_lock() from public,anon,authenticated,service_role;
do $$
declare t text;
begin
  foreach t in array array['es_watchlist','es_holdings','es_profile_preferences',
    'es_virtual_portfolios','es_saved_rules','es_paper_trades','es_guest_import_receipts'] loop
    execute format('create trigger workspace_write_lock before insert or update or delete on public.%I
                    for each statement execute function public.es_workspace_write_lock()',t);
  end loop;
end $$;

-- Simulate the delta against the fixture's final invoker RPC. Bind the
-- canonical jsonb payload to the caller digest independently inside PostgreSQL.
do $patch$
declare definition text:=pg_get_functiondef('public.es_guest_import(jsonb,text,boolean)'::regprocedure);
marker text:='if p_confirm then perform pg_advisory_xact_lock';
begin
  if strpos(definition,marker)=0 then raise exception 'unexpected M2 RPC'; end if;
  execute replace(definition,marker,$body$
    if jsonb_typeof(p_payload->'version')<>'number' or jsonb_typeof(p_payload->'name')<>'string'
      or char_length(p_payload->>'name') not between 1 and 60 or
      exists(select from jsonb_array_elements(p_payload->'watchlist') w
        where w-'symbol'<>'{}'::jsonb or jsonb_typeof(w->'symbol') is distinct from 'string') then
      raise invalid_parameter_value using message='invalid workspace';
    end if;
    if exists(select from jsonb_array_elements(p_payload->'holdings') h
      where h-array['symbol','quantity','avgPrice']<>'{}'::jsonb
        or jsonb_typeof(h->'symbol') is distinct from 'string'
        or jsonb_typeof(h->'quantity') is distinct from 'string'
        or jsonb_typeof(h->'avgPrice') is distinct from 'string'
        or h->>'quantity' !~ '^(0|[1-9][0-9]{0,8})([.][0-9]{1,4})?$'
        or h->>'avgPrice' !~ '^(0|[1-9][0-9]{0,8})([.][0-9]{1,4})?$') then
      raise invalid_parameter_value using message='invalid holdings';
    end if;
    p_digest:=encode(sha256(convert_to(p_digest||p_payload::text,'UTF8')),'hex');
  $body$||marker);
end $patch$;

savepoint synthetic;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":false}',true);
do $$
declare p jsonb:='{"version":3,"name":"First","watchlist":[{"symbol":"TCS"}],"holdings":[],"preferences":null,"paper":[],"virtual":[]}';
begin
  if public.es_guest_import(p,repeat('1',64),true)->>'state'<>'imported' or
     public.es_guest_import(p,repeat('1',64),true)->>'state'<>'already_imported' or
     public.es_guest_import(jsonb_set(p,'{watchlist,0,symbol}','"INFY"'),repeat('1',64),true)->>'state'<>'conflict'
     then raise exception 'payload substitution or replay error'; end if;
  begin
    perform public.es_guest_import(jsonb_set(p,'{watchlist,0,secret}','"x"'),repeat('2',64),false);
    raise exception 'extra field accepted';
  exception when invalid_parameter_value then null; end;
end $$;
-- Roll back the synthetic import while retaining the prototype for two-session tests.
rollback to synthetic;
commit;
