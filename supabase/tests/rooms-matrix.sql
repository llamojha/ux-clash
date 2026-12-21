-- Access/constraint matrix for the rooms migration. Run by supabase/tests/rooms-matrix.sh on a scratch DB.
-- Fails (ON_ERROR_STOP) on the first broken expectation.
\set ON_ERROR_STOP on
\pset pager off
create schema if not exists mx;

create or replace function mx.expect_denied(sql text, who text) returns void language plpgsql as $$
begin
  execute format('set local role %I', who);
  begin
    execute sql;
    reset role;
    raise exception 'EXPECTED DENIED but allowed for %: %', who, sql;
  exception when insufficient_privilege then
    reset role;
  end;
end $$;

create or replace function mx.expect_error(sql text, sqlstate_ text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    if sqlstate = sqlstate_ then return; end if;
    raise exception 'wrong error % (wanted %) for: % -- %', sqlstate, sqlstate_, sql, sqlerrm;
  end;
  raise exception 'EXPECTED ERROR % but succeeded: %', sqlstate_, sql;
end $$;

create or replace function mx.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'ASSERT FAILED: %', msg; end if; end $$;

grant usage on schema mx to anon, authenticated, service_role;

-- ---- 1. anon / authenticated denied on every table, function and sequence --------------------------
begin;
select mx.expect_denied(format('select 1 from public.%I', t), r)
  from unnest(array['uxclash_rooms','uxclash_room_seats','uxclash_room_submissions','uxclash_room_votes','uxclash_room_hits']) t,
       unnest(array['anon','authenticated']) r;
select mx.expect_denied('insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds) values (''ABCDEF'', repeat(''a'',64), ''{}'', 600)', r)
  from unnest(array['anon','authenticated']) r;
select mx.expect_denied('update public.uxclash_rooms set locked = true', r) from unnest(array['anon','authenticated']) r;
select mx.expect_denied('delete from public.uxclash_rooms', r) from unnest(array['anon','authenticated']) r;
select mx.expect_denied('select public.uxclash_room_hit(''x'',''y'',1,60)', r) from unnest(array['anon','authenticated']) r;
select mx.expect_denied('select public.uxclash_room_join(''ABCDEF'',''a'',''a'',repeat(''b'',64))', r) from unnest(array['anon','authenticated']) r;
select mx.expect_denied('select public.uxclash_room_set_phase(''ABCDEF'',''lobby'',''open'')', r) from unnest(array['anon','authenticated']) r;
select mx.expect_denied('select public.uxclash_room_submit(''ABCDEF'',gen_random_uuid(),''a'',''b'')', r) from unnest(array['anon','authenticated']) r;
select mx.expect_denied('select public.uxclash_room_vote(''ABCDEF'',gen_random_uuid(),gen_random_uuid())', r) from unnest(array['anon','authenticated']) r;
select mx.expect_denied('select public.uxclash_room_reconcile(''ABCDEF'')', r) from unnest(array['anon','authenticated']) r;
select mx.expect_denied('select nextval(''public.uxclash_room_hits_id_seq'')', r) from unnest(array['anon','authenticated']) r;
select mx.assert((select bool_and(not has_function_privilege(r, p.oid, 'execute')) from pg_proc p, unnest(array['anon','authenticated']) r
   where p.proname like 'uxclash_room_%' and p.pronamespace = 'public'::regnamespace), 'no function execute for anon/authenticated');
select mx.assert((select count(*) = 6 and bool_and(has_function_privilege('service_role', p.oid, 'execute')) from pg_proc p
   where p.proname like 'uxclash_room_%' and p.pronamespace = 'public'::regnamespace), 'service_role can execute all 6 functions');
-- RLS on, no policies
select mx.assert((select bool_and(relrowsecurity) from pg_class where relname in
  ('uxclash_rooms','uxclash_room_seats','uxclash_room_submissions','uxclash_room_votes','uxclash_room_hits')), 'RLS enabled on all 5 tables');
select mx.assert((select count(*) = 0 from pg_policies where tablename like 'uxclash_room%'), 'no policies defined');
select mx.assert((select count(*) = 0 from information_schema.role_table_grants
   where table_name like 'uxclash_room%' and grantee in ('anon','authenticated','PUBLIC')), 'no table grants to anon/authenticated/public');
commit;

-- ---- 2. service_role allowed ----------------------------------------------------------------------------------
set role service_role;
insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds, voting_seconds)
  values ('ABC234', repeat('a',64), '{"title":"t"}', 600, 120);
select mx.assert((select count(*) from public.uxclash_rooms) = 1, 'service_role can insert/select rooms');
select mx.assert((public.uxclash_room_hit('t','k',2,60)), 'hit 1 ok');
select mx.assert((public.uxclash_room_hit('t','k',2,60)), 'hit 2 ok');
select mx.assert(not (public.uxclash_room_hit('t','k',2,60)), 'hit 3 over limit');
select mx.assert(not (public.uxclash_room_hit('t','k',2,60)), 'hit 4 over limit');
select mx.assert((select count(*) from public.uxclash_room_hits where bucket = 't' and key_hash = 'k') = 2, 'rejected hits are not recorded');
select mx.assert((public.uxclash_room_hit('t','other',2,60)), 'other key independent');
select mx.assert((public.uxclash_room_hit('t2','k',2,60)), 'other bucket independent');
reset role;
-- window expiry: age the hits, next hit is allowed again
update public.uxclash_room_hits set at = now() - interval '2 minutes' where bucket = 't' and key_hash = 'k';
set role service_role;
select mx.assert(public.uxclash_room_hit('t','k',2,60), 'old hits dropped after window');
reset role;

-- ---- 3. constraints ----------------------------------------------------------------------------------------------
select mx.expect_error($$insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds) values ('abc234', repeat('a',64), '{}', 600)$$, '23514');   -- lowercase
select mx.expect_error($$insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds) values ('ABC01I', repeat('a',64), '{}', 600)$$, '23514');   -- ambiguous chars
select mx.expect_error($$insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds) values ('ABC23', repeat('a',64), '{}', 600)$$, '23514');    -- length
select mx.expect_error($$insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds) values ('ABC235', 'nothex', '{}', 600)$$, '23514');
select mx.expect_error($$insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds) values ('ABC235', repeat('a',64), '[]', 600)$$, '23514');
select mx.expect_error($$insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds) values ('ABC235', repeat('a',64), '{}', 100)$$, '23514');  -- duration
select mx.expect_error($$insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds) values ('ABC235', repeat('a',64), '{}', 4000)$$, '23514');
select mx.expect_error($$insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds, max_seats) values ('ABC235', repeat('a',64), '{}', 600, 41)$$, '23514');
select mx.expect_error($$insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds) values ('ABC234', repeat('b',64), '{}', 600)$$, '23505');  -- dup code
select mx.expect_error($$insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds, phase) values ('ABC235', repeat('a',64), '{}', 600, 'x')$$, '23514');

-- ---- 4. flow: join (nickname uniqueness), phases, submit, vote ---------------------------------------------------------
set role service_role;
create temp table ids (name text primary key, id uuid);
grant all on ids to service_role;
select mx.assert((public.uxclash_room_join('NOPE22','a','a',repeat('1',64))->>'error') = 'room_not_found', 'join unknown room');
insert into ids select 'ana', (public.uxclash_room_join('ABC234','Ana','ana',repeat('1',64))->>'seat_id')::uuid;
select mx.assert((select id is not null from ids where name='ana'), 'ana joined');
select mx.assert((public.uxclash_room_join('ABC234','ANA','ana',repeat('2',64))->>'error') = 'nickname_taken', 'nickname unique by key');
set role service_role;
insert into ids select 'bea', (public.uxclash_room_join('ABC234','Bea','bea',repeat('2',64))->>'seat_id')::uuid;
insert into ids select 'cai', (public.uxclash_room_join('ABC234','Cai','cai',repeat('3',64))->>'seat_id')::uuid;
-- not open yet
select mx.assert((public.uxclash_room_submit('ABC234',(select id from ids where name='ana'),'<p>a</p>','p{}')->>'error') = 'bad_phase', 'submit in lobby denied');
select mx.assert((public.uxclash_room_set_phase('ABC234','open','voting')->>'error') = 'bad_phase', 'skip lobby->voting denied');
select mx.assert((public.uxclash_room_set_phase('ABC234','lobby','voting')->>'error') = 'bad_phase', 'lobby->voting denied');
select mx.assert((public.uxclash_room_set_phase('ABC234','lobby','open')->>'ok') = 'true', 'start');
select mx.assert((select submit_until - starts_at = interval '600 seconds' from public.uxclash_rooms where code='ABC234'), 'submit_until = start + duration');
select mx.assert((public.uxclash_room_set_phase('ABC234','lobby','open')->>'error') = 'bad_phase', 'double start denied');
-- late join in open ok, locked denied
insert into ids select 'dan', (public.uxclash_room_join('ABC234','Dan','dan',repeat('4',64))->>'seat_id')::uuid;
reset role;
update public.uxclash_rooms set locked = true where code = 'ABC234';
set role service_role;
select mx.assert((public.uxclash_room_join('ABC234','Eve','eve',repeat('5',64))->>'error') = 'room_locked', 'locked room');
reset role;
update public.uxclash_rooms set locked = false where code = 'ABC234';
set role service_role;
-- submit: ok, resubmit overwrites (one row per seat), foreign seat rejected
select mx.assert((public.uxclash_room_submit('ABC234',(select id from ids where name='ana'),'<p>v1</p>','a{}')->>'ok') = 'true', 'ana submit');
select mx.assert((public.uxclash_room_submit('ABC234',(select id from ids where name='ana'),'<p>v2</p>','a{}')->>'ok') = 'true', 'ana resubmit');
select mx.assert((select count(*) = 1 and min(html) = '<p>v2</p>' from public.uxclash_room_submissions where seat_id=(select id from ids where name='ana')), 'one submission per seat, overwritten');
select mx.assert((public.uxclash_room_submit('ABC234',gen_random_uuid(),'x','y')->>'error') = 'no_seat', 'unknown seat');
select mx.assert((public.uxclash_room_submit('ABC234',(select id from ids where name='bea'),'<p>b</p>','b{}')->>'ok') = 'true', 'bea submit');
select mx.assert((public.uxclash_room_submit('ABC234',(select id from ids where name='cai'),'<p>c</p>','c{}')->>'ok') = 'true', 'cai submit');
-- votes closed during open
select mx.assert((public.uxclash_room_vote('ABC234',(select id from ids where name='bea'),(select id from public.uxclash_room_submissions where seat_id=(select id from ids where name='ana')))->>'error') = 'bad_phase', 'vote during open denied');
-- deadline: age submit_until
reset role;
update public.uxclash_rooms set submit_until = now() - interval '1 second' where code='ABC234';
set role service_role;
select mx.assert((public.uxclash_room_submit('ABC234',(select id from ids where name='ana'),'late','late')->>'error') = 'time_up', 'deadline enforced by DB time');
select mx.assert((public.uxclash_room_set_phase('ABC234','open','voting')->>'ok') = 'true', 'open voting');
select mx.assert((select voting_until - now() between interval '110 seconds' and interval '121 seconds' from public.uxclash_rooms where code='ABC234'), 'voting_until set');
select mx.assert((public.uxclash_room_join('ABC234','Late','late',repeat('6',64))->>'error') = 'bad_phase', 'join during voting denied');
select mx.assert((public.uxclash_room_submit('ABC234',(select id from ids where name='ana'),'x','y')->>'error') = 'bad_phase', 'submit during voting denied');
-- vote rules
create temp table subs as select s.id, n.name from public.uxclash_room_submissions s join ids n on n.id = s.seat_id;
grant all on subs to service_role;
select mx.assert((public.uxclash_room_vote('ABC234',(select id from ids where name='ana'),(select id from subs where name='ana'))->>'error') = 'own_submission', 'author cannot vote own');
select mx.assert((public.uxclash_room_vote('ABC234',(select id from ids where name='bea'),gen_random_uuid())->>'error') = 'no_submission', 'unknown submission');
select mx.assert((public.uxclash_room_vote('ABC234',(select id from ids where name='dan'),(select id from subs where name='ana')))->>'voted' = 'true', 'dan votes ana');
select mx.assert((public.uxclash_room_vote('ABC234',(select id from ids where name='bea'),(select id from subs where name='ana')))->>'votes' = '2', 'bea votes ana (2)');
select mx.assert((public.uxclash_room_vote('ABC234',(select id from ids where name='bea'),(select id from subs where name='ana')))->>'voted' = 'false', 'toggle off');
select mx.assert((select count(*) = 1 from public.uxclash_room_votes), 'one vote left');
-- composite FK: a vote cannot cross rooms even by direct insert
reset role;
insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds) values ('XYZ234', repeat('c',64), '{}', 600);
select mx.expect_error(format($$insert into public.uxclash_room_votes (room_code, submission_id, seat_id) values ('XYZ234', %L, %L)$$, (select id from subs where name='ana'), (select id from ids where name='bea')), '23503');
-- voting auto-closes at voting_until
update public.uxclash_rooms set voting_until = now() - interval '1 second' where code='ABC234';
set role service_role;
select mx.assert((public.uxclash_room_vote('ABC234',(select id from ids where name='cai'),(select id from subs where name='ana'))->>'error') = 'bad_phase', 'vote after voting_until denied');
select mx.assert((select phase = 'closed' from public.uxclash_rooms where code='ABC234'), 'auto closed');
reset role;
update public.uxclash_rooms set phase='voting', voting_until = now() - interval '1 second' where code='ABC234';
set role service_role;
select public.uxclash_room_reconcile('ABC234');
select mx.assert((select phase = 'closed' from public.uxclash_rooms where code='ABC234'), 'reconcile closes');
-- expiry
reset role;
update public.uxclash_rooms set expires_at = now() - interval '1 second' where code='ABC234';
set role service_role;
select mx.assert((public.uxclash_room_join('ABC234','Zed','zed',repeat('7',64))->>'error') = 'room_expired', 'expired join');
select mx.assert((public.uxclash_room_set_phase('ABC234','closed','closed')->>'error') = 'room_expired', 'expired phase');
reset role;

-- ---- 5. max seats (40) ------------------------------------------------------------------------------------------------------
set role service_role;
select count(*) from (select public.uxclash_room_join('XYZ234','n'||g,'n'||g,lpad(to_hex(g),64,'0')) from generate_series(1,40) g) q;
select mx.assert((public.uxclash_room_join('XYZ234','n41','n41',lpad(to_hex(41),64,'0'))->>'error') = 'room_full', 'seat 41 refused');
reset role;
select mx.assert((select count(*) = 40 from public.uxclash_room_seats where room_code='XYZ234'), '40 seats exactly');

-- ---- 6. cascade on room delete --------------------------------------------------------------------------------------------
delete from public.uxclash_rooms where code in ('ABC234','XYZ234');
select mx.assert((select count(*) = 0 from public.uxclash_room_seats), 'seats cascaded');
select mx.assert((select count(*) = 0 from public.uxclash_room_submissions), 'submissions cascaded');
select mx.assert((select count(*) = 0 from public.uxclash_room_votes), 'votes cascaded');
-- service_role cannot delete rooms (cleanup is a privileged manual job)
insert into public.uxclash_rooms (code, host_hash, challenge, duration_seconds) values ('DEL234', repeat('d',64), '{}', 600);
select mx.expect_denied('delete from public.uxclash_rooms', 'service_role');
drop schema mx cascade;
select 'MATRIX OK' as result;
