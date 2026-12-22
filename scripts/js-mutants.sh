#!/usr/bin/env bash
# Mutation check for the TypeScript rooms code: weakens a security rule in a scratch copy; vitest must FAIL.
# Usage: scripts/js-mutants.sh   (run from anywhere; needs node_modules in the repo)
set -uo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
cp -r "$root/src" "$root/tests" "$root/vitest.config.ts" "$root/package.json" "$root/tsconfig.json" "$work/"
ln -s "$root/node_modules" "$work/node_modules"
survivors=0
# file|sed expression
mutants=(
  "src/lib/rooms/http.ts|s/if (!origin) throw new RoomError(\"bad_origin\")/if (false) throw new RoomError(\"bad_origin\")/"
  "src/lib/rooms/http.ts|s/if (!allowed.includes(host)) throw new RoomError(\"bad_origin\")/if (false) throw new RoomError(\"bad_origin\")/"
  "src/lib/rooms/http.ts|s/if (total > maxBytes) {/if (false) {/"
  "src/lib/rooms/http.ts|s/; HttpOnly; SameSite=Lax/; SameSite=Lax/"
  "src/lib/rooms/service.ts|s/sanitizeHtml(html)/html/"
  "src/lib/rooms/service.ts|s/sanitizeCss(css)/css/"
  "src/lib/rooms/service.ts|s/if (a.role !== \"host\") throw/if (false) throw/"
  "src/lib/rooms/service.ts|s/safeEqualHex(sha256Hex(creds.host), room.host_hash)/!!creds.host/"
  "src/lib/rooms/service.ts|s/(role === \"seat\" \&\& (room.phase === \"voting\" || room.phase === \"closed\"))/(role === \"seat\")/"
  "src/lib/rooms/service.ts|s/const showVotes = role === \"host\" || room.phase === \"closed\"/const showVotes = true/"
  "src/lib/rooms/service.ts|s/submitted: access.role === \"host\" ? submitted.has(s.id) : false/submitted: submitted.has(s.id)/"
  "src/lib/rooms/service.ts|s/await rateLimit(store, \"submit\", seat.id)//"
  "src/lib/rooms/service.ts|s/await rateLimit(store, \"join\", ip)//"
  "src/lib/rooms/service.ts|s/if (access.role === \"seat\") return { token: null as string | null }/if (false) return { token: null as string | null }/"
  "src/lib/rooms/route.ts|s/host: opts.ignoreHost ? null/host: false ? null/"
  "src/lib/rooms/nickname.ts|s/const key = nickname.toLowerCase().normalize(\"NFKC\")/const key = nickname/"
  "src/lib/rooms/store.ts|s/if (process.env.NODE_ENV !== \"production\") return (g.__uxcRoomsMemory ??= new MemoryStore())/return (g.__uxcRoomsMemory ??= new MemoryStore())/"
  "src/lib/rooms/memory-store.ts|s/if (sub.seat_id === seatId) return { ok: false, error: \"own_submission\" }//"
  "src/lib/rooms/memory-store.ts|s/if (r.submit_until \&\& Date.parse(r.submit_until) <= this.now()) return { ok: false, error: \"time_up\" }//"
  "src/lib/rooms/memory-store.ts|s/if (inRoom.length >= r.max_seats) return { ok: false, error: \"room_full\" }//"
  "src/app/api/rooms/[code]/vote/route.ts|s/requireSeat(access)/access.seat!/"
  "src/lib/supabase/service.ts|s/^import \"server-only\"//"
)
for m in "${mutants[@]}"; do
  f="${m%%|*}"; expr="${m#*|}"
  cp "$work/$f" "$work/$f.orig"
  sed -i "$expr" "$work/$f"
  if cmp -s "$work/$f" "$work/$f.orig"; then echo "NO-OP   $f :: $expr"; survivors=$((survivors+1)); mv "$work/$f.orig" "$work/$f"; continue; fi
  if (cd "$work" && npx vitest run >/dev/null 2>&1); then echo "SURVIVED $f :: $expr"; survivors=$((survivors+1)); else echo "killed   $f :: ${expr:0:60}"; fi
  mv "$work/$f.orig" "$work/$f"
done
echo "survivors: $survivors"
exit $survivors
