#!/usr/bin/env bash
# Mutation check for the SQL matrix: each mutant weakens the migration in a scratch copy; the matrix must FAIL.
# Usage: PGHOST=... PGPORT=... PGUSER=... supabase/tests/sql-mutants.sh   (needs python3)
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
work="$(mktemp -d)"
mig=supabase/migrations/202612220001_uxclash_rooms.sql
survivors=0
# name|python regex pattern|replacement
mutants=(
  "no-rls-on-rooms|alter table public.uxclash_rooms            enable row level security;|"
  "anon-keeps-grants|from public, anon, authenticated, service_role;|from service_role;"
  "service-can-delete-rooms|grant select, insert, update on public.uxclash_rooms to service_role;|grant select, insert, update, delete on public.uxclash_rooms to service_role;"
  "functions-public|revoke all on function public.uxclash_room_vote\\(text, uuid, uuid\\) from public, anon, authenticated;|"
  "no-own-vote-check|if author = p_seat_id then return jsonb_build_object\\('ok', false, 'error', 'own_submission'\\); end if;|"
  "no-deadline|if r.submit_until <= now\\(\\) then return jsonb_build_object\\('ok', false, 'error', 'time_up'\\); end if;|"
  "no-seat-cap|if n >= r.max_seats then return jsonb_build_object\\('ok', false, 'error', 'room_full'\\); end if;|"
  "no-lock-check|if r.locked then return jsonb_build_object\\('ok', false, 'error', 'room_locked'\\); end if;|"
  "join-any-phase|if r.phase not in \\('lobby', 'open'\\) then return jsonb_build_object\\('ok', false, 'error', 'bad_phase'\\); end if;|"
  "no-cascade-seats|room_code      text not null references public.uxclash_rooms \\(code\\) on delete cascade|room_code      text not null references public.uxclash_rooms (code)"
  "nickname-not-unique|unique \\(room_code, nickname_key\\),|"
  "code-format-open|check \\(code ~ '\\^\\[A-HJ-NP-Z2-9\\]\\{6\\}\\$'\\)|"
  "no-voting-gate|if r.phase <> 'voting' then return jsonb_build_object\\('ok', false, 'error', 'bad_phase'\\); end if;|"
  "no-expiry-on-join|if r.expires_at <= now\\(\\) then return jsonb_build_object\\('ok', false, 'error', 'room_expired'\\); end if;\n  if r.phase not in|if r.phase not in"
)
for m in "${mutants[@]}"; do
  IFS='|' read -r name pat rep <<<"$m"
  rm -rf "$work/t"; mkdir -p "$work/t/supabase/tests" "$work/t/supabase/migrations" "$work/t/docs"
  cp "$here"/rooms-matrix.* "$work/t/supabase/tests/"; cp "$root/docs/rooms-rollback.sql" "$work/t/docs/"
  PAT="$pat" REP="$rep" SRC="$root/$mig" DST="$work/t/$mig" python3 -I -c '
import os,re
s=open(os.environ["SRC"]).read()
n,c=re.subn(os.environ["PAT"],os.environ["REP"].replace("\\n","\n"),s,count=1)
assert c==1,"mutation did not apply"
open(os.environ["DST"],"w").write(n)' || { echo "BAD MUTANT $name"; survivors=$((survivors+1)); continue; }
  if bash "$work/t/supabase/tests/rooms-matrix.sh" >/dev/null 2>&1; then echo "SURVIVED  $name"; survivors=$((survivors+1)); else echo "killed    $name"; fi
done
echo "survivors: $survivors"
exit $survivors
