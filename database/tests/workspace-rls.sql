-- Isolated PostgreSQL only: simulated Supabase auth schema/roles.
-- Run on a fresh disposable database as its administrator.
\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(auth.jwt()->>'sub', '')::uuid
$$;
grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid(), auth.jwt() to authenticated, anon;
insert into auth.users values ('11111111-1111-4111-8111-111111111111'), ('22222222-2222-4222-8222-222222222222');
\ir ../schema/mu02_workspace.sql
\ir ../schema/m2_personal.sql
\ir ../schema/m2_virtual.sql
\ir ../schema/m2_guest_import.sql
\ir ../schema/m2_rules.sql
begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":false}',true);
insert into public.es_holdings (user_id,symbol,slot,quantity,avg_price,source) values
 ('11111111-1111-4111-8111-111111111111','INFY',1,7,1234.5000,'manual');
insert into public.es_watchlist(user_id,symbol,slot) values ('11111111-1111-4111-8111-111111111111','INFY',1);
do $$ begin
  if (select count(*) from public.es_holdings) <> 1 then raise exception 'A cannot read own holdings'; end if;
  if (select count(*) from public.es_watchlist) <> 1 then raise exception 'A cannot read own watchlist'; end if;
  begin
    insert into public.es_holdings(user_id,symbol,slot,quantity,avg_price,source) values
      ('22222222-2222-4222-8222-222222222222','TCS',1,1,1,'manual');
    raise exception 'cross-owner insert permitted';
  exception when insufficient_privilege then null; end;
  begin
    update public.es_holdings set user_id='22222222-2222-4222-8222-222222222222';
    raise exception 'owner reassignment permitted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.es_watchlist(user_id,symbol,slot) values ('22222222-2222-4222-8222-222222222222','TCS',1);
    raise exception 'cross-owner watchlist insert permitted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.es_holdings(user_id,symbol,slot,quantity,avg_price,source) values
      ('11111111-1111-4111-8111-111111111111','TCS',2,1,0.12345,'manual');
    raise exception 'excess decimal precision permitted';
  exception when check_violation then null; end;
  begin
    insert into public.es_holdings(user_id,symbol,slot,quantity,avg_price,source) values
      ('11111111-1111-4111-8111-111111111111','TCS',2,1,1,'csv'),
      ('11111111-1111-4111-8111-111111111111','INFY',3,1,1,'csv');
    raise exception 'duplicate batch permitted';
  exception when unique_violation then null; end;
  if exists(select 1 from public.es_holdings where symbol='TCS') then raise exception 'partial batch write'; end if;
  begin
    insert into public.es_holdings(user_id,symbol,slot,quantity,avg_price,source) values
      ('11111111-1111-4111-8111-111111111111','TCS',1,1,1,'manual');
    raise exception 'duplicate holding slot permitted';
  exception when unique_violation then null; end;
  begin
    insert into public.es_watchlist(user_id,symbol,slot) values
      ('11111111-1111-4111-8111-111111111111','TCS',26);
    raise exception 'watchlist capacity bypass';
  exception when check_violation then null; end;
  begin
    insert into public.es_holdings(user_id,symbol,slot,quantity,avg_price,source) values
      ('11111111-1111-4111-8111-111111111111','TCS',101,1,1,'manual');
    raise exception 'holding capacity bypass';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","is_anonymous":false}',true);
do $$ declare n integer; begin
  if exists(select 1 from public.es_holdings) or exists(select 1 from public.es_watchlist) then raise exception 'B sees A'; end if;
  update public.es_holdings set quantity=99; get diagnostics n=row_count;
  if n<>0 then raise exception 'B modifies A'; end if;
  delete from public.es_watchlist; get diagnostics n=row_count;
  if n<>0 then raise exception 'B deletes A'; end if;
end $$;
insert into public.es_holdings(user_id,symbol,slot,quantity,avg_price,source) values ('22222222-2222-4222-8222-222222222222','INFY',1,2,500,'manual');
insert into public.es_watchlist(user_id,symbol,slot) values ('22222222-2222-4222-8222-222222222222','INFY',1);
update public.es_holdings set quantity=3;
delete from public.es_watchlist;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":false}',true);
do $$ begin
  if (select quantity from public.es_holdings) <> 7 then raise exception 'A changed'; end if;
  if (select count(*) from public.es_watchlist) <> 1 then raise exception 'A watchlist changed'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":true}',true);
do $$ begin
  if exists(select 1 from public.es_holdings) or exists(select 1 from public.es_watchlist) then raise exception 'anonymous JWT access'; end if;
  begin
    insert into public.es_watchlist(user_id,symbol,slot) values ('11111111-1111-4111-8111-111111111111','TCS',2);
    raise exception 'anonymous JWT write';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin
    perform 1 from public.es_holdings; raise exception 'anon grant';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":false}',true);
insert into public.es_profile_preferences(user_id,display_name,risk_level,capital) values ('11111111-1111-4111-8111-111111111111','A','MODERATE',10000);
insert into public.es_paper_trades(user_id,id,slot,symbol,quantity,entry_price) values ('11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',1,'INFY',3,100.25);
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","is_anonymous":false}',true);
do $$ declare n integer; begin
  if exists(select 1 from public.es_profile_preferences) or exists(select 1 from public.es_paper_trades) then raise exception 'B sees A personal records'; end if;
  update public.es_profile_preferences set capital=99; get diagnostics n=row_count;
  if n<>0 then raise exception 'B edits A'; end if;
  update public.es_paper_trades set exit_price=110,closed_at=now(); get diagnostics n=row_count;
  if n<>0 then raise exception 'B closes A'; end if;
  begin
    insert into public.es_profile_preferences(user_id,display_name,risk_level,capital) values ('11111111-1111-4111-8111-111111111111','B','MODERATE',100);
    raise exception 'cross owner profile insert';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":false}',true);
do $$ declare n integer; begin
  begin
    update public.es_paper_trades set quantity=99; raise exception 'entry rewrite';
  exception when insufficient_privilege then null; end;
  update public.es_paper_trades set exit_price=110,closed_at=now(); get diagnostics n=row_count;
  if n<>1 then raise exception 'A cannot close own trade'; end if;
  update public.es_paper_trades set exit_price=120,closed_at=now(); get diagnostics n=row_count;
  if n<>0 then raise exception 'closed trade rewrite'; end if;
  if (select exit_price from public.es_paper_trades)<>110 then raise exception 'close not preserved'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":true}',true);
do $$ begin
  if exists(select 1 from public.es_profile_preferences) or exists(select 1 from public.es_paper_trades) then raise exception 'anonymous JWT access'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  begin
    perform 1 from public.es_paper_trades; raise exception 'anon grant';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":false}',true);
insert into public.es_virtual_portfolios(user_id,id,slot,name,positions,observations) values
 ('11111111-1111-4111-8111-111111111111','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',1,'Learning','[{"symbol":"INFY","quantity":"3","avgPrice":"100.25"}]','[{"date":"2026-12-15","value":"320.25"}]');
do $$ begin
  begin
    update public.es_virtual_portfolios set positions='[{"symbol":"INFY","quantity":"3","avgPrice":"100.25","token":"x"}]';
    raise exception 'extra field allowed';
  exception when check_violation then null; end;
  begin
    update public.es_virtual_portfolios set observations='[{"date":"2026-02-30","value":"1"}]';
    raise exception 'invalid date allowed';
  exception when check_violation then null; end;
  begin
    update public.es_virtual_portfolios set positions='[{"symbol":"INFY","quantity":"3","avgPrice":"1"},{"symbol":"INFY","quantity":"2","avgPrice":"1"}]';
    raise exception 'duplicate position allowed';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","is_anonymous":false}',true);
do $$ declare n integer; begin
  if exists(select 1 from public.es_virtual_portfolios) then raise exception 'B reads A virtual'; end if;
  update public.es_virtual_portfolios set name='B'; get diagnostics n=row_count;
  if n<>0 then raise exception 'B updates A'; end if;
  delete from public.es_virtual_portfolios; get diagnostics n=row_count;
  if n<>0 then raise exception 'B deletes A'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":true}',true);
do $$ begin
  if exists(select 1 from public.es_virtual_portfolios) then raise exception 'anonymous JWT reads virtual'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform 1 from public.es_virtual_portfolios;raise exception 'anon grant';
  exception when insufficient_privilege then null;end;
end $$;
rollback;


begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":false}',true);
do $$
declare payload jsonb:='{"version":3,"name":"Guest","watchlist":[{"symbol":"INFY"}],"holdings":[{"symbol":"INFY","quantity":"7","avgPrice":"1234.50"}],"preferences":{"displayName":"Guest","riskLevel":"MODERATE","capital":"10000"},"paper":[{"id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","symbol":"INFY","quantity":"2","entryPrice":"100.25","exitPrice":"110","openedAt":"2026-12-01T00:00:00.000Z","closedAt":"2026-12-02T00:00:00.000Z"}],"virtual":[{"id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","name":"Learning","positions":[],"observations":[]}]}'::jsonb;
begin
  if public.es_guest_import(payload,repeat('a',64),false)->>'state'<>'ready' then raise exception 'preview not ready'; end if;
  if exists(select 1 from public.es_holdings) or exists(select 1 from public.es_guest_import_receipts) then raise exception 'preview wrote data'; end if;
  begin
    perform public.es_guest_import(jsonb_set(payload,'{virtual,0,name}','""'),repeat('b',64),true);
    raise exception 'invalid late record accepted';
  exception when check_violation then null; end;
  if exists(select 1 from public.es_holdings) or exists(select 1 from public.es_paper_trades) or exists(select 1 from public.es_guest_import_receipts) then raise exception 'partial migration'; end if;
  if public.es_guest_import(payload,repeat('a',64),true)->>'state'<>'imported' then raise exception 'import failed'; end if;
  if public.es_guest_import(payload,repeat('a',64),true)->>'state'<>'already_imported' then raise exception 'replay not recognized'; end if;
  if (select quantity*avg_price from public.es_holdings)<>8641.5 or (select count(*) from public.es_holdings)<>1 then raise exception 'acquisition cost changed'; end if;
  if (select opened_at from public.es_paper_trades)<>'2026-12-01T00:00:00Z'::timestamptz or (select exit_price from public.es_paper_trades)<>110 then raise exception 'paper history lost'; end if;
  if public.es_guest_import(payload,repeat('c',64),true)->>'state'<>'conflict' then raise exception 'second migration accepted'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","is_anonymous":false}',true);
do $$ begin
  if exists(select 1 from public.es_guest_import_receipts) or exists(select 1 from public.es_holdings) or exists(select 1 from public.es_paper_trades) then raise exception 'cross account import exposure'; end if;
  insert into public.es_watchlist(user_id,symbol,slot) values(auth.uid(),'TCS',1);
  if public.es_guest_import('{"version":3,"name":"B","watchlist":[{"symbol":"INFY"}],"holdings":[],"preferences":null,"paper":[],"virtual":[]}',repeat('a',64),true)->>'state'<>'conflict' then raise exception 'nonempty account import accepted'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":true}',true);
do $$ begin
  if exists(select 1 from public.es_guest_import_receipts) then raise exception 'anonymous receipt access'; end if;
  begin
    perform public.es_guest_import('{}',repeat('a',64),false);
    raise exception 'anonymous function access';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.es_guest_import('{}',repeat('a',64),false);raise exception 'anon execute grant';
  exception when insufficient_privilege then null;end;
end $$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":false}',true);
insert into public.es_saved_rules(user_id,id,kind,slot,definition) values(auth.uid(),'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','alert',1,'{"id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","kind":"alert","name":"Price review","symbol":"INFY","exchange":"NSE","condition":"price_above","threshold":"1200","enabled":true}');
do $$ begin
  if (select count(*) from public.es_saved_rules)<>1 then raise exception 'own rules unavailable'; end if;
  begin
    update public.es_saved_rules set definition=definition||'{"token":"unexpected"}';
    raise exception 'invalid field accepted';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","is_anonymous":false}',true);
do $$ begin
  if exists(select 1 from public.es_saved_rules) then raise exception 'cross account rule read'; end if;
  delete from public.es_saved_rules;
  if found then raise exception 'cross account delete'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":true}',true);
do $$ begin
  if exists(select 1 from public.es_saved_rules) then raise exception 'anonymous rule read'; end if;
end $$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":false}',true);
do $$
declare payload jsonb:='{"version":4,"name":"Rule workspace","watchlist":[],"holdings":[],"preferences":null,"paper":[],"virtual":[],"rules":[{"id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","kind":"alert","name":"Price review","symbol":"INFY","exchange":"NSE","condition":"price_above","threshold":"1200","enabled":true},{"id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","kind":"strategy","name":"Draft","symbol":"TCS","exchange":"NSE","condition":"rsi_below","threshold":"30","quantity":"2","stopLoss":"2","takeProfit":"5"}]}'::jsonb;
begin
  if public.es_guest_import(payload,repeat('d',64),false)->>'state'<>'ready' then raise exception 'v4 preview failed'; end if;
  if exists(select 1 from public.es_saved_rules) then raise exception 'preview wrote rules'; end if;
  if public.es_guest_import(payload,repeat('d',64),true)->>'state'<>'imported' then raise exception 'v4 import failed'; end if;
  if (select count(*) from public.es_saved_rules)<>2 then raise exception 'missing imported definitions'; end if;
  if public.es_guest_import(payload,repeat('d',64),true)->>'state'<>'already_imported' then raise exception 'duplicate v4 import'; end if;
end $$;
rollback;
