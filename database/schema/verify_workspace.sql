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
