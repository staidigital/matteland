-- Sabotasje: læreren kan jevne ut en skjev kamp mens runden pågår. Inngrepene vises for spillerne som hendelser i
-- spillet («Et jordskjelv rammer Nordlandet!»), ikke som at læreren griper inn.
--
--   Forsyninger  Hver spiller i en klan får 30 soldater. Hjelper de svake i stedet for å straffe de sterke.
--   Jordskjelv   Et område mister halvparten av forsvarerne. Missilforsvar hjelper ikke mot naturen.
--   Storm        En klan kan ikke angripe eller sende nuker i noen minutter. Opphører av seg selv.
--
-- Funksjonene tar rommet som parameter, som moc_start_round, og virker bare på runden som pågår i det rommet. Edge
-- Function administrer-spillere sjekker at brukeren er lærer i rommet eller hovedadmin.
--
-- Kjøres i SQL Editor på en database som allerede har spill-klanstorrelse.sql, rett før den nye Edge Function
-- (administrer-spillere) og frontenden publiseres. Kan kjøres midt i en runde.

begin;

-- Klanen hendelsen gjelder, så klientene kan vise animasjonen over alle områdene til klanen
alter table public.round_events
  add column clan_id uuid references public.clans (id) on delete set null;

-- Tidsbegrensede effekter på en klan. Radene slettes ikke når tiden er ute: until avgjør om effekten fortsatt virker.
create table public.round_clan_effects (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds (id) on delete cascade,
  clan_id uuid not null references public.clans (id) on delete cascade,
  kind text not null check (kind in ('storm')),
  until timestamptz not null,
  created_at timestamptz not null default now()
);
create index on public.round_clan_effects (round_id, clan_id, kind, until);

alter table public.round_clan_effects enable row level security;

create policy "Runder i eget rom" on public.round_clan_effects for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id));

revoke all on public.round_clan_effects from anon, authenticated;
grant select on public.round_clan_effects to authenticated;
grant all on public.round_clan_effects to service_role;

alter publication supabase_realtime add table public.round_clan_effects;

-- Runden som pågår i rommet, eller null
create function public.moc_room_round(p_room uuid)
returns uuid
language sql
stable
set search_path = ''
as $$
  select id from public.rounds where room_id = p_room and ends_at > now()
$$;

-- Om klanen er rammet av en storm som ikke har lagt seg ennå
create function public.moc_in_storm(p_round uuid, p_clan uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.round_clan_effects
      where round_id = p_round and clan_id = p_clan and kind = 'storm' and until > now()
  )
$$;

-- Som før, men en klan i storm kan ikke angripe
create or replace function public.moc_attack(p_player uuid, p_region text, p_soldiers integer)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_round uuid;
  v_username text;
  v_clan uuid;
  v_clan_name text;
  v_region public.regions;
  v_target public.round_regions;
  v_stats public.player_stats;
  v_strength integer;
  v_captured boolean;
begin
  v_round := public.moc_active_round(p_player);
  if v_round is null then
    raise exception 'Ingen runde er i gang.' using errcode = 'P0001';
  end if;
  select p.username, p.clan_id, c.name into v_username, v_clan, v_clan_name
    from public.players p join public.clans c on c.id = p.clan_id
    where p.id = p_player;
  if v_clan is null then
    raise exception 'Du er ikke med i en klan.' using errcode = 'P0001';
  end if;
  if public.moc_in_storm(v_round, v_clan) then
    raise exception 'Stormen hindrer klanen din i å angripe. Vent til den har lagt seg.' using errcode = 'P0001';
  end if;
  if p_soldiers is null or p_soldiers < 1 then
    raise exception 'Du må sende minst én soldat.' using errcode = 'P0001';
  end if;

  update public.player_stats set soldiers = soldiers - p_soldiers
    where round_id = v_round and player_id = p_player and soldiers >= p_soldiers
    returning * into v_stats;
  if not found then
    raise exception 'Du har ikke nok soldater.' using errcode = 'P0001';
  end if;

  select * into v_region from public.regions where id = p_region;
  select * into v_target from public.round_regions
    where round_id = v_round and region_id = p_region for update;
  if v_target.region_id is null or v_region.locked then
    raise exception 'Dette området kan ikke angripes.' using errcode = 'P0001';
  end if;
  if v_target.clan_id is not distinct from v_clan then
    raise exception 'Området tilhører allerede klanen din.' using errcode = 'P0001';
  end if;

  -- Må grense til et område klanen holder. En klan uten områder kan angripe hvor som helst.
  if exists (select 1 from public.round_regions where round_id = v_round and clan_id = v_clan)
     and not exists (
       select 1 from public.round_regions
       where round_id = v_round and clan_id = v_clan and region_id = any (v_region.neighbors)
     ) then
    raise exception 'Området grenser ikke til klanen din.' using errcode = 'P0001';
  end if;

  v_strength := ceil(v_target.defenders * v_region.defense);
  v_captured := p_soldiers > v_strength;
  if v_captured then
    update public.round_regions set clan_id = v_clan, defenders = p_soldiers - v_strength
      where round_id = v_round and region_id = p_region;
    update public.player_stats set regions_captured = regions_captured + 1
      where round_id = v_round and player_id = p_player
      returning * into v_stats;
    insert into public.round_events (round_id, message)
      values (v_round, v_clan_name || ' erobret ' || v_region.name || ' (' || v_username || ')');
  else
    update public.round_regions
      set defenders = greatest(defenders - floor(p_soldiers / v_region.defense)::integer, 0)
      where round_id = v_round and region_id = p_region;
    insert into public.round_events (round_id, message)
      values (v_round, v_clan_name || ' angrep ' || v_region.name || ', men forsvaret holdt');
  end if;

  return jsonb_build_object('erobret', v_captured, 'status', to_jsonb(v_stats));
end;
$$;

-- Som før, men en klan i storm kan ikke sende nuker
create or replace function public.moc_nuke(p_player uuid, p_region text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_round uuid;
  v_username text;
  v_clan uuid;
  v_clan_name text;
  v_region_name text;
  v_target public.round_regions;
  v_neighbors text[];
  v_stats public.player_stats;
  v_intercepted boolean;
begin
  v_round := public.moc_active_round(p_player);
  if v_round is null then
    raise exception 'Ingen runde er i gang.' using errcode = 'P0001';
  end if;
  select p.username, p.clan_id, c.name into v_username, v_clan, v_clan_name
    from public.players p join public.clans c on c.id = p.clan_id
    where p.id = p_player;
  if v_clan is null then
    raise exception 'Du er ikke med i en klan.' using errcode = 'P0001';
  end if;
  if public.moc_in_storm(v_round, v_clan) then
    raise exception 'Stormen hindrer klanen din i å sende nuker. Vent til den har lagt seg.' using errcode = 'P0001';
  end if;

  update public.player_stats set gold = gold - 150
    where round_id = v_round and player_id = p_player and gold >= 150
    returning * into v_stats;
  if not found then
    raise exception 'Du har ikke nok gull.' using errcode = 'P0001';
  end if;

  select * into v_target from public.round_regions
    where round_id = v_round and region_id = p_region;
  if v_target.region_id is null then
    raise exception 'Dette området kan ikke nukes.' using errcode = 'P0001';
  end if;
  select name, neighbors into v_region_name, v_neighbors from public.regions where id = p_region;

  -- Låser området og naboene i fast rekkefølge, så to nuker samtidig ikke venter på hverandre for alltid
  perform 1 from public.round_regions
    where round_id = v_round and (region_id = p_region or region_id = any (v_neighbors))
    order by region_id
    for update;
  select * into v_target from public.round_regions
    where round_id = v_round and region_id = p_region;
  if v_target.clan_id is not distinct from v_clan then
    raise exception 'Du kan ikke nuke din egen klan.' using errcode = 'P0001';
  end if;

  delete from public.round_missile_defenses where round_id = v_round and region_id = p_region;
  v_intercepted := found;

  if v_intercepted then
    insert into public.round_events (round_id, message, effect, region_id)
      values (v_round, v_clan_name || ' sendte en nuke mot ' || v_region_name || ', men den ble skutt ned!', 'nuke_intercepted', p_region);
  else
    update public.round_regions set clan_id = null, defenders = 0
      where round_id = v_round and region_id = p_region;
    -- Gjelder alle naboene, også dem klanen som sendte nuken selv eier
    update public.round_regions set defenders = floor(defenders * 0.5)::integer
      where round_id = v_round and region_id = any (v_neighbors);
    update public.player_stats set nukes_hit = nukes_hit + 1
      where round_id = v_round and player_id = p_player
      returning * into v_stats;
    insert into public.round_events (round_id, message, effect, region_id)
      values (v_round, v_clan_name || ' nuket ' || v_region_name || ' (' || v_username || '). Naboene mistet halvparten av troppene.', 'nuke_hit', p_region);
  end if;

  return jsonb_build_object('avskutt', v_intercepted, 'status', to_jsonb(v_stats));
end;
$$;

-- Forsyninger: hver spiller i klanen får 30 soldater
create function public.moc_sabotage_supplies(p_room uuid, p_clan uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_round uuid;
  v_clan_name text;
  v_players integer;
begin
  v_round := public.moc_room_round(p_room);
  if v_round is null then
    raise exception 'Ingen runde er i gang.' using errcode = 'P0001';
  end if;
  select name into v_clan_name from public.clans where id = p_clan and room_id = p_room;
  if v_clan_name is null then
    raise exception 'Fant ikke klanen.' using errcode = 'P0001';
  end if;

  update public.player_stats s set soldiers = s.soldiers + 30
    from public.players p
    where s.round_id = v_round and p.id = s.player_id and p.clan_id = p_clan;
  get diagnostics v_players = row_count;
  if v_players = 0 then
    raise exception 'Klanen har ingen spillere i runden.' using errcode = 'P0001';
  end if;

  insert into public.round_events (round_id, message, effect, clan_id)
    values (v_round, 'Forsyninger har nådd ' || v_clan_name || '! Hver spiller får 30 soldater.', 'forsyninger', p_clan);
  return jsonb_build_object('spillere', v_players);
end;
$$;

-- Jordskjelv: området mister halvparten av forsvarerne, rundet opp. Missilforsvaret blir stående.
create function public.moc_sabotage_earthquake(p_room uuid, p_region text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_round uuid;
  v_region_name text;
  v_before integer;
  v_after integer;
begin
  v_round := public.moc_room_round(p_room);
  if v_round is null then
    raise exception 'Ingen runde er i gang.' using errcode = 'P0001';
  end if;

  select rr.defenders, g.name into v_before, v_region_name
    from public.round_regions rr join public.regions g on g.id = rr.region_id
    where rr.round_id = v_round and rr.region_id = p_region
    for update of rr;
  if not found then
    raise exception 'Fant ikke området.' using errcode = 'P0001';
  end if;
  if v_before < 1 then
    raise exception 'Området har ingen forsvarere.' using errcode = 'P0001';
  end if;

  v_after := floor(v_before * 0.5)::integer;
  update public.round_regions set defenders = v_after
    where round_id = v_round and region_id = p_region;

  insert into public.round_events (round_id, message, effect, region_id)
    values (
      v_round,
      'Et jordskjelv rammer ' || v_region_name || '! ' || (v_before - v_after)
        || case when v_before - v_after = 1 then ' forsvarer flyktet.' else ' forsvarere flyktet.' end,
      'jordskjelv',
      p_region
    );
  return jsonb_build_object('tap', v_before - v_after, 'forsvarere', v_after);
end;
$$;

-- Storm: klanen kan ikke angripe eller sende nuker på 1–10 minutter. Kan ikke legges på en klan som allerede er i storm.
create function public.moc_sabotage_storm(p_room uuid, p_clan uuid, p_minutes integer)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_round uuid;
  v_clan_name text;
  v_until timestamptz;
begin
  v_round := public.moc_room_round(p_room);
  if v_round is null then
    raise exception 'Ingen runde er i gang.' using errcode = 'P0001';
  end if;
  if p_minutes is null or p_minutes < 1 or p_minutes > 10 then
    raise exception 'Stormen må vare 1–10 minutter.' using errcode = 'P0001';
  end if;

  -- Låser klanen, så to stormer samtidig ikke begge slipper gjennom sjekken under
  select name into v_clan_name from public.clans where id = p_clan and room_id = p_room for update;
  if v_clan_name is null then
    raise exception 'Fant ikke klanen.' using errcode = 'P0001';
  end if;
  if public.moc_in_storm(v_round, p_clan) then
    raise exception 'Klanen er allerede rammet av en storm.' using errcode = 'P0001';
  end if;

  v_until := now() + make_interval(mins => p_minutes);
  insert into public.round_clan_effects (round_id, clan_id, kind, until)
    values (v_round, p_clan, 'storm', v_until);

  insert into public.round_events (round_id, message, effect, clan_id)
    values (
      v_round,
      'En storm raser over ' || v_clan_name || '! Klanen kan ikke angripe eller sende nuker på ' || p_minutes
        || case when p_minutes = 1 then ' minutt.' else ' minutter.' end,
      'storm',
      p_clan
    );
  return jsonb_build_object('til', v_until);
end;
$$;

-- Bare Edge Functions får kalle funksjonene. Læreren sjekkes i administrer-spillere.
revoke execute on function
  public.moc_room_round(uuid), public.moc_in_storm(uuid, uuid),
  public.moc_sabotage_supplies(uuid, uuid), public.moc_sabotage_earthquake(uuid, text),
  public.moc_sabotage_storm(uuid, uuid, integer)
from public, anon, authenticated;

grant execute on function
  public.moc_room_round(uuid), public.moc_in_storm(uuid, uuid),
  public.moc_sabotage_supplies(uuid, uuid), public.moc_sabotage_earthquake(uuid, text),
  public.moc_sabotage_storm(uuid, uuid, integer)
to service_role;

commit;
