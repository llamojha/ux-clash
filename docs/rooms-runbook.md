# Rooms ("modo clase") runbook

1. Apply `supabase/migrations/202612220001_uxclash_rooms.sql` on the Supabase project (preview first). Rollback: `docs/rooms-rollback.sql`.
   **Right after applying, reload the PostgREST schema cache** or the new RPCs answer 404 and every room call returns 500: run `notify pgrst, 'reload schema';` in the SQL editor (or Dashboard → API → reload schema). Then check grants with `\dp public.uxclash_room*` (only `service_role` may have privileges).
2. Server-only env vars (Vercel, Preview): `SUPABASE_SERVICE_ROLE_KEY` (never `NEXT_PUBLIC_`), `UXC_ROOMS_ENABLED=true`. `NEXT_PUBLIC_SUPABASE_URL` is already set.
3. Local dev without Supabase: `UXC_ROOMS_ENABLED=true bun dev` uses an in-memory store (non-production only, lost on restart).
4. Check a running server: `BASE_URL=https://<preview> node scripts/verify-rooms.mjs`.
5. Cleanup of old rooms is manual: `docs/rooms-cleanup.sql` (the app never deletes).
6. Prove the migration on a scratch Postgres: `PGHOST=... PGPORT=... PGUSER=... supabase/tests/rooms-matrix.sh`.

## Standalone API regression check

Use Node 22.12 and a clean checkout without Supabase environment variables or
dotenv files. Public values can be embedded at build time. Run these in order.

```sh
bun install --frozen-lockfile
bun run build
UXC_TEST_BUILD=1 bun run test tests/rooms/runtime.test.ts --no-file-parallelism
```

The test starts the standalone server with and without Node's require(esm)
support and a loopback PostgREST stub. It checks cold and warm routes, guest
creation with HTML, host reload and failure responses. Verify real database
grants and persistence separately on an authorized disposable preview.

An HTML 500 on a POST-only GET can indicate a module load failure. Check the
first exception and deployed Node version before changing database settings.
On jsdom upgrades, recheck the stylesheet loader and run the creation test.
GET controls alone never exercise lazy HTML sanitization.
