-- Read-only inspection for an explicitly approved development project.
-- Expected: two rows, row_security and force_row_security true;
-- authenticated CRUD true, anon/service_role direct CRUD false.
select c.relname as table_name, c.relrowsecurity as row_security,
       c.relforcerowsecurity as force_row_security,
       has_table_privilege('authenticated',c.oid,'SELECT') and has_table_privilege('authenticated',c.oid,'INSERT')
         and has_table_privilege('authenticated',c.oid,'UPDATE') and has_table_privilege('authenticated',c.oid,'DELETE') as authenticated_crud,
       has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') as anon_any_crud,
       has_table_privilege('service_role',c.oid,'SELECT,INSERT,UPDATE,DELETE') as service_role_any_crud
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname in ('es_holdings','es_watchlist') order by c.relname;

-- Expected: two owner policies, authenticated only, ALL, non-null USING and WITH CHECK.
select tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname='public' and tablename in ('es_holdings','es_watchlist')
order by tablename,policyname;

-- Review the complete seven-table manifest, including column-level updates.
-- Only the authenticated role should have access. Inspect definitions as
-- well as object names before proposing a delta against a separate project.
select c.relname,c.relrowsecurity,c.relforcerowsecurity,
       has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') as anon_any,
       has_table_privilege('service_role',c.oid,'SELECT,INSERT,UPDATE,DELETE') as service_any,
       array(select attname from pg_attribute a where a.attrelid=c.oid and attnum>0 and not attisdropped
             and has_column_privilege('authenticated',c.oid,attnum,'UPDATE') order by attnum) as updatable,
       array(select policyname from pg_policies where schemaname='public' and tablename=c.relname order by policyname) as policies
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname in ('es_holdings','es_watchlist','es_paper_trades',
 'es_profile_preferences','es_saved_rules','es_virtual_portfolios','es_guest_import_receipts')
order by c.relname;
select p.oid::regprocedure,p.prosecdef,p.proconfig,p.proacl,pg_get_functiondef(p.oid)
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('es_guest_import','es_saved_rule_valid','es_virtual_valid','es_workspace_write_lock')
order by p.proname;
