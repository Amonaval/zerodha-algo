#!/bin/sh
# Local only. Creates its own private cluster, with no TCP listener.
set -eu
cd "$(dirname "$0")"
unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGOPTIONS PGPASSWORD
root=$(mktemp -d /tmp/equitysaar-XXXXXXXX)
export PGHOST="$root" PGUSER=fixture_admin PGDATABASE=postgres PGPORT=5432
export PGOPTIONS='-c statement_timeout=15000'
cluster() { pg_ctl -D "$root/db" -l "$root/server.log" -o "-k $root -c listen_addresses=''" -w "$@"; }
cleanup() {
  if [ -f "$root/db/postmaster.pid" ]; then pg_ctl -D "$root/db" -m immediate -w stop || return; fi
  rm -rf -- "$root"
}
trap cleanup EXIT
trap 'exit 1' INT TERM
initdb -U "$PGUSER" -D "$root/db" --auth-local=trust --auth-host=reject -E UTF8 --no-locale >/dev/null
cluster start
sql() { psql -X -qAt -v ON_ERROR_STOP=1 "$@"; }
sql -f workspace-rls.sql -f transfer-guards.sql >/dev/null
a=11111111-1111-4111-8111-111111111111
b=22222222-2222-4222-8222-222222222222
login() { printf '%s\n' "begin; set local role authenticated; set local \"request.jwt.claims\"='{\"sub\":\"$1\",\"is_anonymous\":false}';"; }
as_user() { sql -c "$(login "$1") $2; commit;"; }
payload='{"version":4,"name":"Test","watchlist":[{"symbol":"TCS"}],"holdings":[],
 "preferences":{"displayName":"Sample","riskLevel":"MODERATE","capital":"10000"},
 "paper":[{"id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","symbol":"TCS","quantity":"2","entryPrice":"100.25","exitPrice":"110","openedAt":"2026-12-01T00:00:00.000Z","closedAt":"2026-12-02T00:00:00.000Z"}],
 "virtual":[{"id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","name":"Learning","positions":[],"observations":[]}],
 "rules":[{"id":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","kind":"alert","name":"Review","symbol":"TCS","exchange":"NSE","condition":"price_above","threshold":"1200","enabled":true},
 {"id":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","kind":"strategy","name":"Draft","symbol":"TCS","exchange":"NSE","condition":"price_above","threshold":"100","quantity":"2.0000","stopLoss":"2","takeProfit":"5"}]}'
transfer="select public.es_guest_import('$payload',repeat('1',64),true)->>'state'"
wait_lock() {
  for i in $(seq 1 100); do
    if [ "$(sql -c "select exists(select from pg_locks where locktype='advisory' and granted=$1)")" = t ]; then return; fi
    sleep .05
  done
  echo "Missing expected advisory lock (granted=$1)" >&2
  exit 1
}
# Hold the writer open until the other session has actually blocked.
mkfifo "$root/writer"
sql < "$root/writer" &
writer=$!
exec 3>"$root/writer"
login "$a" >&3
echo "insert into es_holdings(user_id,symbol,slot,quantity,avg_price,source) values(auth.uid(),'INFY',1,3.1234,100.25,'manual');" >&3
wait_lock true
as_user "$a" "$transfer" >"$root/result" 3>&- &
reader=$!
wait_lock false
test "$(as_user "$b" "$transfer")" = imported
echo 'commit;' >&3
exec 3>&-
wait "$writer"
wait "$reader"
test "$(cat "$root/result")" = conflict

check() {
  query="select (select count(*) from es_holdings),
    (select count(*) from es_watchlist),(select count(*) from es_guest_import_receipts),
    (select count(*) from es_paper_trades),(select count(*) from es_virtual_portfolios),
    (select count(*) from es_profile_preferences),(select count(*) from es_saved_rules)"
  test "$(as_user "$a" "$query")" = '1|0|0|0|0|0|0'
  test "$(as_user "$b" "$query")" = '0|1|1|1|1|1|2'
  test "$(as_user "$a" "select symbol='INFY' and quantity*avg_price=313.12085 from es_holdings")" = t
  test "$(as_user "$b" "select closed_at='2026-12-02T00:00:00Z' and (exit_price-entry_price)*quantity=19.50 from es_paper_trades")" = t
  test "$(as_user "$b" "select definition->>'threshold' from es_saved_rules where kind='alert'")" = 1200
  test "$(as_user "$b" "select definition->>'quantity' from es_saved_rules where kind='strategy'")" = 2.0000
  test "$(as_user "$b" "$transfer")" = already_imported
}
check
pg_dump -f "$root/backup.sql" postgres
cluster restart
check
sql -c 'create database recovered'
export PGDATABASE=recovered
# pg_dump 17 emits this session setting even for a PostgreSQL 16 server.
sed '/^SET transaction_timeout = 0;$/d' "$root/backup.sql" > "$root/restore.sql"
sql -f "$root/restore.sql" >/dev/null
check
echo 'Passed RLS, concurrent import/CRUD, isolation, restart, restore and replay.'
