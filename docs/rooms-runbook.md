# Rooms ("modo clase") runbook

1. Apply `supabase/migrations/202612220001_uxclash_rooms.sql` on the Supabase project (preview first). Rollback: `docs/rooms-rollback.sql`.
   **Right after applying, reload the PostgREST schema cache** or the new RPCs answer 404 and every room call returns 500: run `notify pgrst, 'reload schema';` in the SQL editor (or Dashboard → API → reload schema). Then check grants with `\dp public.uxclash_room*` (only `service_role` may have privileges).
2. Server-only env vars (Vercel, Preview): `SUPABASE_SERVICE_ROLE_KEY` (never `NEXT_PUBLIC_`), `UXC_ROOMS_ENABLED=true`. `NEXT_PUBLIC_SUPABASE_URL` is already set.
3. Local dev without Supabase: `UXC_ROOMS_ENABLED=true bun dev` uses an in-memory store (non-production only, lost on restart).
4. Check a running server: `BASE_URL=https://<preview> node scripts/verify-rooms.mjs`.
5. Cleanup of old rooms is manual: `docs/rooms-cleanup.sql` (the app never deletes).
6. Prove the migration on a scratch Postgres: `PGHOST=... PGPORT=... PGUSER=... supabase/tests/rooms-matrix.sh`.
