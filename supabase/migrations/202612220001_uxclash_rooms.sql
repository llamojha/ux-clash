-- UX Clash "modo clase" (rooms). ADDITIVE ONLY: new tables/functions, no change to existing objects.
-- Access model: browsers never touch these tables. Every access goes through the Next.js API
-- routes using the service-role key. RLS is enabled with no policies; anon/authenticated get nothing.
-- Rollback: docs/rooms-rollback.sql

create table public.uxclash_rooms (
  code             text primary key check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  host_hash        text not null check (host_hash ~ '^[0-9a-f]{64}$'),
  challenge        jsonb not null check (jsonb_typeof(challenge) = 'object' and pg_column_size(challenge) <= 120000),
  duration_seconds int  not null check (duration_seconds between 300 and 3600),
  voting_seconds   int  not null default 600 check (voting_seconds between 60 and 1800),
  phase            text not null default 'lobby' check (phase in ('lobby', 'open', 'voting', 'closed')),
  locked           boolean not null default false,
  max_seats        int  not null default 40 check (max_seats between 1 and 40),
  starts_at        timestamptz,
  submit_until     timestamptz,
  voting_until     timestamptz,
  expires_at       timestamptz not null default (now() + interval '24 hours'),
  created_at       timestamptz not null default now()
);

create table public.uxclash_room_seats (
  id             uuid primary key default gen_random_uuid(),
  room_code      text not null references public.uxclash_rooms (code) on delete cascade,
  nickname       text not null check (char_length(nickname) between 1 and 32),
  nickname_key   text not null check (char_length(nickname_key) between 1 and 64),
  token_hash     text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at     timestamptz not null default now(),
  unique (room_code, nickname_key),
  unique (id, room_code)
);

create table public.uxclash_room_submissions (
  id          uuid primary key default gen_random_uuid(),
  room_code   text not null,
  seat_id     uuid not null,
  html        text not null check (char_length(html) <= 40000),
  css         text not null check (char_length(css) <= 40000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (room_code, seat_id),
  unique (id, room_code),
  foreign key (seat_id, room_code) references public.uxclash_room_seats (id, room_code) on delete cascade
);

create table public.uxclash_room_votes (
  room_code      text not null,
  submission_id  uuid not null,
  seat_id        uuid not null,
  created_at     timestamptz not null default now(),
  primary key (submission_id, seat_id),
  foreign key (submission_id, room_code) references public.uxclash_room_submissions (id, room_code) on delete cascade,
  foreign key (seat_id, room_code) references public.uxclash_room_seats (id, room_code) on delete cascade
);

create table public.uxclash_room_hits (
  id        bigserial primary key,
  bucket    text not null check (char_length(bucket) <= 40),
  key_hash  text not null check (char_length(key_hash) <= 64),
  at        timestamptz not null default now()
);

create index uxclash_room_seats_room_idx on public.uxclash_room_seats (room_code, created_at);
create index uxclash_room_submissions_room_idx on public.uxclash_room_submissions (room_code, created_at);
create index uxclash_room_votes_room_idx on public.uxclash_room_votes (room_code);
create index uxclash_room_hits_lookup_idx on public.uxclash_room_hits (bucket, key_hash, at);
create index uxclash_rooms_expires_idx on public.uxclash_rooms (expires_at);

alter table public.uxclash_rooms            enable row level security;
alter table public.uxclash_room_seats       enable row level security;
alter table public.uxclash_room_submissions enable row level security;
alter table public.uxclash_room_votes       enable row level security;
alter table public.uxclash_room_hits        enable row level security;

revoke all on public.uxclash_rooms, public.uxclash_room_seats, public.uxclash_room_submissions,
              public.uxclash_room_votes, public.uxclash_room_hits from public, anon, authenticated, service_role;
revoke all on sequence public.uxclash_room_hits_id_seq from public, anon, authenticated, service_role;

grant select, insert, update on public.uxclash_rooms to service_role;
grant select, insert, update on public.uxclash_room_seats to service_role;
grant select, insert, update on public.uxclash_room_submissions to service_role;
grant select, insert, delete on public.uxclash_room_votes to service_role;
grant select, insert, delete on public.uxclash_room_hits to service_role;
grant usage on sequence public.uxclash_room_hits_id_seq to service_role;
-- No delete grant on rooms/seats/submissions: cleanup is a manual job run by the maintainer
-- with a privileged role (docs/rooms-cleanup.sql); the app never deletes rooms.

-- ---------------------------------------------------------------------------
-- Functions (atomic rules). SECURITY INVOKER: they run as service_role, which has the grants above.
-- All return jsonb {ok:true,...} or {ok:false,error:'<code>'}; the API maps codes to HTTP errors.
-- ---------------------------------------------------------------------------

-- Close voting when its deadline has passed. Called by the API on every request.
create function public.uxclash_room_reconcile(p_code text) returns void
language sql set search_path = public, pg_temp as $$
  update public.uxclash_rooms
     set phase = 'closed'
   where code = p_code and phase = 'voting' and voting_until <= now();
$$;

create function public.uxclash_room_join(p_code text, p_nickname text, p_nickname_key text, p_token_hash text)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare r public.uxclash_rooms; n int; sid uuid;
begin
  select * into r from public.uxclash_rooms where code = p_code for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'room_not_found'); end if;
  if r.expires_at <= now() then return jsonb_build_object('ok', false, 'error', 'room_expired'); end if;
  if r.phase not in ('lobby', 'open') then return jsonb_build_object('ok', false, 'error', 'bad_phase'); end if;
  if r.locked then return jsonb_build_object('ok', false, 'error', 'room_locked'); end if;
  select count(*) into n from public.uxclash_room_seats where room_code = p_code;
  if n >= r.max_seats then return jsonb_build_object('ok', false, 'error', 'room_full'); end if;
  begin
    insert into public.uxclash_room_seats (room_code, nickname, nickname_key, token_hash)
    values (p_code, p_nickname, p_nickname_key, p_token_hash) returning id into sid;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'nickname_taken');
  end;
  return jsonb_build_object('ok', true, 'seat_id', sid);
end $$;

-- Host phase transitions with server time. p_from must equal the current phase (compare-and-set).
create function public.uxclash_room_set_phase(p_code text, p_from text, p_to text)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare r public.uxclash_rooms;
begin
  select * into r from public.uxclash_rooms where code = p_code for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'room_not_found'); end if;
  if r.expires_at <= now() then return jsonb_build_object('ok', false, 'error', 'room_expired'); end if;
  if r.phase = 'voting' and r.voting_until <= now() then
    update public.uxclash_rooms set phase = 'closed' where code = p_code;
    r.phase := 'closed';
  end if;
  if r.phase <> p_from then return jsonb_build_object('ok', false, 'error', 'bad_phase'); end if;
  if p_from = 'lobby' and p_to = 'open' then
    update public.uxclash_rooms
       set phase = 'open', starts_at = now(), submit_until = now() + make_interval(secs => r.duration_seconds)
     where code = p_code;
  elsif p_from = 'open' and p_to = 'voting' then
    update public.uxclash_rooms
       set phase = 'voting', voting_until = now() + make_interval(secs => r.voting_seconds)
     where code = p_code;
  elsif p_from in ('open', 'voting') and p_to = 'closed' then
    update public.uxclash_rooms set phase = 'closed' where code = p_code;
  else
    return jsonb_build_object('ok', false, 'error', 'bad_phase');
  end if;
  return jsonb_build_object('ok', true);
end $$;

create function public.uxclash_room_submit(p_code text, p_seat_id uuid, p_html text, p_css text)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare r public.uxclash_rooms; ts timestamptz;
begin
  select * into r from public.uxclash_rooms where code = p_code for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'room_not_found'); end if;
  if r.expires_at <= now() then return jsonb_build_object('ok', false, 'error', 'room_expired'); end if;
  if r.phase <> 'open' then return jsonb_build_object('ok', false, 'error', 'bad_phase'); end if;
  if r.submit_until <= now() then return jsonb_build_object('ok', false, 'error', 'time_up'); end if;
  if not exists (select 1 from public.uxclash_room_seats where id = p_seat_id and room_code = p_code) then
    return jsonb_build_object('ok', false, 'error', 'no_seat');
  end if;
  insert into public.uxclash_room_submissions (room_code, seat_id, html, css)
  values (p_code, p_seat_id, p_html, p_css)
  on conflict (room_code, seat_id) do update set html = excluded.html, css = excluded.css, updated_at = now()
  returning updated_at into ts;
  return jsonb_build_object('ok', true, 'updated_at', ts);
end $$;

-- Toggle a vote. A seat may not vote for its own submission.
create function public.uxclash_room_vote(p_code text, p_seat_id uuid, p_submission_id uuid)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare r public.uxclash_rooms; author uuid; removed int; v int;
begin
  select * into r from public.uxclash_rooms where code = p_code for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'room_not_found'); end if;
  if r.expires_at <= now() then return jsonb_build_object('ok', false, 'error', 'room_expired'); end if;
  if r.phase = 'voting' and r.voting_until <= now() then
    update public.uxclash_rooms set phase = 'closed' where code = p_code;
    r.phase := 'closed';
  end if;
  if r.phase <> 'voting' then return jsonb_build_object('ok', false, 'error', 'bad_phase'); end if;
  if not exists (select 1 from public.uxclash_room_seats where id = p_seat_id and room_code = p_code) then
    return jsonb_build_object('ok', false, 'error', 'no_seat');
  end if;
  select seat_id into author from public.uxclash_room_submissions
   where id = p_submission_id and room_code = p_code;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_submission'); end if;
  if author = p_seat_id then return jsonb_build_object('ok', false, 'error', 'own_submission'); end if;
  delete from public.uxclash_room_votes where submission_id = p_submission_id and seat_id = p_seat_id;
  get diagnostics removed = row_count;
  if removed = 0 then
    insert into public.uxclash_room_votes (room_code, submission_id, seat_id) values (p_code, p_submission_id, p_seat_id);
  end if;
  select count(*) into v from public.uxclash_room_votes where submission_id = p_submission_id;
  return jsonb_build_object('ok', true, 'voted', removed = 0, 'votes', v);
end $$;

-- Rate limit: records a hit and returns true while within p_limit hits per p_window_seconds
-- (rejected calls are not recorded).
-- Also drops this key's hits older than the window (housekeeping on the same key only).
create function public.uxclash_room_hit(p_bucket text, p_key_hash text, p_limit int, p_window_seconds int)
returns boolean language plpgsql set search_path = public, pg_temp as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_bucket || ':' || p_key_hash, 0));
  delete from public.uxclash_room_hits
   where bucket = p_bucket and key_hash = p_key_hash and at < now() - make_interval(secs => p_window_seconds);
  select count(*) into n from public.uxclash_room_hits where bucket = p_bucket and key_hash = p_key_hash;
  -- Over the limit: refuse WITHOUT recording the call, so a flood neither grows the table nor extends the window.
  if n >= p_limit then return false; end if;
  insert into public.uxclash_room_hits (bucket, key_hash) values (p_bucket, p_key_hash);
  return true;
end $$;

revoke all on function public.uxclash_room_reconcile(text) from public, anon, authenticated;
revoke all on function public.uxclash_room_join(text, text, text, text) from public, anon, authenticated;
revoke all on function public.uxclash_room_set_phase(text, text, text) from public, anon, authenticated;
revoke all on function public.uxclash_room_submit(text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.uxclash_room_vote(text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.uxclash_room_hit(text, text, int, int) from public, anon, authenticated;
grant execute on function public.uxclash_room_reconcile(text) to service_role;
grant execute on function public.uxclash_room_join(text, text, text, text) to service_role;
grant execute on function public.uxclash_room_set_phase(text, text, text) to service_role;
grant execute on function public.uxclash_room_submit(text, uuid, text, text) to service_role;
grant execute on function public.uxclash_room_vote(text, uuid, uuid) to service_role;
grant execute on function public.uxclash_room_hit(text, text, int, int) to service_role;
