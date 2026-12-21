#!/usr/bin/env bash
# Proves supabase/migrations/202612220001_uxclash_rooms.sql on a scratch Postgres (>=15).
# Usage: PGHOST=<socket dir or host> PGPORT=<port> PGUSER=<superuser> supabase/tests/rooms-matrix.sh
# A fresh uniquely named database is created per run (never dropped here; drop it yourself if you want).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
db="uxc_rooms_$(date +%s)_$$"
psqlx() { psql -X -q -v ON_ERROR_STOP=1 "$@"; }

psqlx -d postgres -c "create database $db"
# Roles are cluster-wide: create only if missing. Stub Supabase's default grants for new public objects.
psqlx -d postgres <<'SQL'
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin; end if;
end $$;
SQL
psqlx -d "$db" <<'SQL'
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
-- stand-ins for the existing app tables (must be unchanged by the migration)
create table public.uxclash_challenges (id uuid primary key default gen_random_uuid(), slug text);
create table public.uxclash_submissions (id uuid primary key default gen_random_uuid(), user_id uuid, html text);
create table public.uxclash_likes (user_id uuid, submission_id uuid);
SQL

snap() { psqlx -d "$db" -Atc "select md5(string_agg(table_name||column_name||data_type||is_nullable, ',' order by table_name, ordinal_position)) from information_schema.columns where table_schema='public' and table_name in ('uxclash_challenges','uxclash_submissions','uxclash_likes')"; }
before="$(snap)"
psqlx -d "$db" -f "$root/supabase/migrations/202612220001_uxclash_rooms.sql"
[ "$before" = "$(snap)" ] || { echo "FAIL: existing tables changed"; exit 1; }
# Additive-only guard: the migration must not alter/drop anything pre-existing.
if grep -Eiq '^\s*(alter\s+table\s+(public\.)?uxclash_(challenges|submissions|likes|ai_scores)|drop\s)' "$root/supabase/migrations/202612220001_uxclash_rooms.sql"; then
  echo "FAIL: migration touches existing objects"; exit 1; fi

psqlx -d "$db" -f "$here/rooms-matrix.sql" | tail -3

# Rollback leaves nothing behind and keeps existing tables; migration re-applies cleanly.
psqlx -d "$db" -f "$root/docs/rooms-rollback.sql"
left="$(psqlx -d "$db" -Atc "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'uxclash_room%'") $(psqlx -d "$db" -Atc "select count(*) from pg_proc where proname like 'uxclash_room%'")"
[ "$left" = "0 0" ] || { echo "FAIL: rollback left objects: $left"; exit 1; }
[ "$before" = "$(snap)" ] || { echo "FAIL: rollback changed existing tables"; exit 1; }
psqlx -d "$db" -f "$root/supabase/migrations/202612220001_uxclash_rooms.sql"
echo "ROLLBACK + REAPPLY OK (database $db)"
