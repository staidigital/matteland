-- Læreren velger hvilke temaer oppgavene skal trekkes fra før en runde starter. Kjøres i SQL Editor på en database
-- som allerede har spill-rom.sql, før de nye Edge Functions (administrer-spillere og spill) og frontenden publiseres.
-- Den gamle Edge Function virker fortsatt etterpå, fordi temaene er valgfrie og null betyr alle.

begin;

alter table public.rounds add column topics text[];

drop function public.moc_start_round(uuid, integer);

-- Starter en ny runde i rommet. Forrige runde i rommet slettes. Andre rom berøres ikke.
-- p_topics er temaene oppgavene skal trekkes fra. Null betyr alle.
create function public.moc_start_round(p_room uuid, p_minutes integer, p_topics text[] default null)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_round uuid;
  v_clans integer;
begin
  -- Hindrer at to samtidige kall starter hver sin runde i samme rom
  perform 1 from public.rooms where id = p_room for update;
  if not found then
    raise exception 'Fant ikke rommet.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.rounds where room_id = p_room and ends_at > now()) then
    raise exception 'En runde er allerede i gang.' using errcode = 'P0001';
  end if;

  -- Spillere som er valgt bort, er ikke med. Klaner de etterlater tomme, skal ikke få område på kartet.
  update public.players set clan_id = null
    where room_id = p_room and not in_next_round and clan_id is not null;
  delete from public.clans c
    where c.room_id = p_room and not exists (select 1 from public.players p where p.clan_id = c.id);

  select count(*) into v_clans from public.clans where room_id = p_room;
  if v_clans = 0 then
    raise exception 'Fordel spillerne på klaner først.' using errcode = 'P0001';
  end if;
  if v_clans > (select count(*) from public.regions where start_order is not null) then
    raise exception 'Det er for mange klaner til kartet.' using errcode = 'P0001';
  end if;

  delete from public.rounds where room_id = p_room;
  insert into public.rounds (room_id, ends_at, topics)
    values (p_room, now() + make_interval(mins => p_minutes), p_topics)
    returning id into v_round;

  insert into public.round_regions (round_id, region_id, defenders)
    select v_round, id, start_defenders from public.regions where not locked;

  update public.round_regions rr
    set clan_id = s.clan_id, defenders = 15
    from (
      select r.id as region_id, c.id as clan_id
      from (select id, row_number() over (order by start_order) as nr from public.regions where start_order is not null) r
      join (select id, row_number() over (order by name) as nr from public.clans where room_id = p_room) c on c.nr = r.nr
    ) s
    where rr.round_id = v_round and rr.region_id = s.region_id;

  insert into public.player_stats (round_id, player_id, soldiers)
    select v_round, id, 20 from public.players where room_id = p_room and clan_id is not null;

  insert into public.round_events (round_id, message) values (v_round, 'Runden har startet!');
  return v_round;
end;
$$;

revoke execute on function public.moc_start_round(uuid, integer, text[]) from public, anon, authenticated;
grant execute on function public.moc_start_round(uuid, integer, text[]) to service_role;

commit;
