-- Manual cleanup for UX Clash rooms. The app never deletes rooms. Run with a privileged role
-- (Supabase SQL editor) when you want, e.g. weekly. Cascades to seats, submissions and votes.
delete from public.uxclash_rooms where expires_at < now() - interval '7 days';
delete from public.uxclash_room_hits where at < now() - interval '1 day';
