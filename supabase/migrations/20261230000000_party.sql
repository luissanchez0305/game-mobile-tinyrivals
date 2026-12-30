-- Group games: rooms that several phones share by polling.
--
-- The tables live in their own schema, which the REST API does not expose. Phones can only call the
-- party_* functions below, and every call after joining needs the secret token of one player.

create schema if not exists party;

create table party.rooms (
  code text primary key,
  -- Goes up on every change. Phones poll with the version they have and get the view only when it differs.
  version integer not null default 1,
  next_player integer not null default 0,
  -- The whole game, including hidden hands. Handed out only by party_read, to a phone about to move.
  state jsonb,
  -- What each player may see, by player id, plus "watch" for people who joined mid-game.
  views jsonb not null default '{}',
  touched_at timestamptz not null default now()
);
create index rooms_touched_at on party.rooms (touched_at);

create table party.players (
  room text not null references party.rooms (code) on delete cascade,
  id integer not null,
  token uuid not null unique default gen_random_uuid(),
  name text not null,
  color smallint not null,
  seen_at timestamptz not null default now(),
  primary key (room, id)
);

-- Drawing strokes. Kept apart from the game so a stroke never collides with a guess, and phones fetch only new ones.
create table party.ink (
  id bigint generated always as identity primary key,
  room text not null references party.rooms (code) on delete cascade,
  player integer not null,
  turn integer not null,
  data jsonb not null
);
create index ink_room on party.ink (room, id);

-- Belt and braces: no policies, so even an exposed schema would show nothing.
alter table party.rooms enable row level security;
alter table party.players enable row level security;
alter table party.ink enable row level security;

create function party.now_ms() returns bigint
language sql stable set search_path = '' as $$
  select (extract(epoch from clock_timestamp()) * 1000)::bigint
$$;

create function party.clean_name(p_name text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 12), ''), 'Player')
$$;

create function party.player_list(p_code text) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'name', name, 'color', color, 'online', seen_at > now() - interval '20 seconds'
  ) order by id), '[]'::jsonb)
  from party.players where room = p_code
$$;

-- Seats someone in a room. The caller must hold the lock on the room's row.
create function party.seat(p_code text, p_name text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_id integer;
  v_color integer;
  v_token uuid;
begin
  select min(c) into v_color from generate_series(0, 7) c
    where not exists (select 1 from party.players p where p.room = p_code and p.color = c);
  if v_color is null then
    return jsonb_build_object('error', 'full');
  end if;
  update party.rooms set next_player = next_player + 1, version = version + 1, touched_at = now()
    where code = p_code returning next_player - 1 into v_id;
  insert into party.players (room, id, name, color)
    values (p_code, v_id, party.clean_name(p_name), v_color) returning token into v_token;
  return jsonb_build_object('code', p_code, 'token', v_token, 'id', v_id);
end
$$;

-- Opens a room and seats its first player.
create function public.party_create(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
  v_made text;
begin
  -- Old rooms go when new ones come, so no scheduled job is needed.
  delete from party.rooms where touched_at < now() - interval '6 hours';
  for attempt in 1..20 loop
    -- No vowels, so no words. No 0/O or 1/I, so it can be read out loud.
    select string_agg(substr('BCDFGHJKLMNPQRSTVWXZ', 1 + floor(random() * 20)::integer, 1), '')
      into v_code from generate_series(1, 5);
    insert into party.rooms (code) values (v_code) on conflict do nothing returning code into v_made;
    if v_made is not null then
      return party.seat(v_made, p_name);
    end if;
  end loop;
  return jsonb_build_object('error', 'busy');
end
$$;

-- Joins a room. A phone that was already in it passes its old token and gets its seat back.
create function public.party_join(p_code text, p_name text, p_token uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(btrim(p_code));
  v_id integer;
begin
  perform 1 from party.rooms where code = v_code for update;
  if not found then
    return jsonb_build_object('error', 'no_room');
  end if;
  update party.players set seen_at = now() where room = v_code and token = p_token returning id into v_id;
  if v_id is not null then
    return jsonb_build_object('code', v_code, 'token', p_token, 'id', v_id);
  end if;
  if (select count(*) from party.players where room = v_code) >= 8 then
    -- A full room gives up the seats of phones that have been gone for a while.
    delete from party.players where room = v_code and seen_at < now() - interval '5 minutes';
  end if;
  return party.seat(v_code, p_name);
end
$$;

-- The call every phone repeats. Says who is here, and hands out the view and strokes only when there is something new.
create function public.party_poll(p_code text, p_token uuid, p_version integer, p_ink bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id integer;
  v_seen timestamptz;
  v_version integer;
  v_view jsonb;
begin
  select id, seen_at into v_id, v_seen from party.players where room = p_code and token = p_token;
  if v_id is null then
    return jsonb_build_object('gone', true);
  end if;
  if v_seen < now() - interval '4 seconds' then
    update party.players set seen_at = now() where room = p_code and id = v_id;
  end if;
  select version, case when version <> p_version then coalesce(views -> v_id::text, views -> 'watch') end
    into v_version, v_view from party.rooms where code = p_code;
  return jsonb_build_object(
    'now', party.now_ms(), 'me', v_id, 'version', v_version, 'view', v_view, 'players', party.player_list(p_code),
    'ink', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'by', i.player, 'turn', i.turn, 'd', i.data) order by i.id), '[]'::jsonb)
            from party.ink i where i.room = p_code and i.id > p_ink)
  );
end
$$;

-- The whole game, for a phone that is about to make a move.
create function public.party_read(p_code text, p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id integer;
begin
  select id into v_id from party.players where room = p_code and token = p_token;
  if v_id is null then
    return jsonb_build_object('gone', true);
  end if;
  return (select jsonb_build_object('now', party.now_ms(), 'me', v_id, 'version', version, 'state', state, 'players', party.player_list(p_code))
          from party.rooms where code = p_code);
end
$$;

-- Saves a move, but only if nobody else saved one since p_version was read. The loser of a race reads again and retries.
create function public.party_write(p_code text, p_token uuid, p_version integer, p_state jsonb, p_views jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_version integer;
begin
  if not exists (select 1 from party.players where room = p_code and token = p_token) then
    return jsonb_build_object('gone', true);
  end if;
  if octet_length(p_state::text) + octet_length(p_views::text) > 200000 then
    raise exception 'party state too large';
  end if;
  update party.rooms set state = p_state, views = p_views, version = version + 1, touched_at = now()
    where code = p_code and version = p_version returning version into v_version;
  if v_version is null then
    return jsonb_build_object('conflict', true);
  end if;
  return jsonb_build_object('version', v_version);
end
$$;

-- Adds strokes to the drawing of one turn. Strokes of earlier turns are dropped.
create function public.party_ink(p_code text, p_token uuid, p_turn integer, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id integer;
begin
  select id into v_id from party.players where room = p_code and token = p_token;
  if v_id is null then
    return jsonb_build_object('gone', true);
  end if;
  if octet_length(p_data::text) > 20000 or (select count(*) from party.ink where room = p_code and turn = p_turn) >= 500 then
    return jsonb_build_object('full', true);
  end if;
  delete from party.ink where room = p_code and turn < p_turn;
  insert into party.ink (room, player, turn, data) values (p_code, v_id, p_turn, p_data);
  return jsonb_build_object('ok', true);
end
$$;

-- Gives up the seat. The last one out removes the room.
create function public.party_leave(p_code text, p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from party.rooms where code = p_code for update;
  delete from party.players where room = p_code and token = p_token;
  if found then
    update party.rooms set version = version + 1 where code = p_code;
    delete from party.rooms r where r.code = p_code and not exists (select 1 from party.players p where p.room = r.code);
  end if;
  return jsonb_build_object('ok', true);
end
$$;

revoke all on schema party from public;
revoke all on all tables in schema party from public;
revoke all on all functions in schema party from public;
revoke execute on function
  public.party_create(text), public.party_join(text, text, uuid), public.party_poll(text, uuid, integer, bigint),
  public.party_read(text, uuid), public.party_write(text, uuid, integer, jsonb, jsonb),
  public.party_ink(text, uuid, integer, jsonb), public.party_leave(text, uuid)
from public;
grant execute on function
  public.party_create(text), public.party_join(text, text, uuid), public.party_poll(text, uuid, integer, bigint),
  public.party_read(text, uuid), public.party_write(text, uuid, integer, jsonb, jsonb),
  public.party_ink(text, uuid, integer, jsonb), public.party_leave(text, uuid)
to anon, authenticated;
