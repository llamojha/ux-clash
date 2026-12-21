-- Rollback for supabase/migrations/202612220001_uxclash_rooms.sql
-- Drops ONLY the objects that migration created. Existing UX Clash tables are untouched.
drop function if exists public.uxclash_room_hit(text, text, int, int);
drop function if exists public.uxclash_room_vote(text, uuid, uuid);
drop function if exists public.uxclash_room_submit(text, uuid, text, text);
drop function if exists public.uxclash_room_set_phase(text, text, text);
drop function if exists public.uxclash_room_join(text, text, text, text);
drop function if exists public.uxclash_room_reconcile(text);
drop table if exists public.uxclash_room_votes;
drop table if exists public.uxclash_room_submissions;
drop table if exists public.uxclash_room_seats;
drop table if exists public.uxclash_room_hits;
drop table if exists public.uxclash_rooms;
