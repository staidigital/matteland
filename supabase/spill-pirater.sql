-- Pirater: av og til går pirater i land på et tilfeldig kystområde og tar det, uansett hvem som eier det, hvor mange
-- forsvarere som står der og om området har missilforsvar. Klanene kan ta området tilbake med et vanlig angrep og får
-- en liten gull-belønning. Pirater som ikke blir jaget, sprer seg sakte til naboområdene.
--
--   Varsel     Hvert angrep varsles 5 sekunder før det skjer (round_events.effect = 'pirater_varsel'), så klientene
--              kan vise «Piratangrep!» med nedtelling. Så tar piratene området (effect = 'pirater').
--   Kyst       regions.coastal er generert av scripts/lag-kart.mjs (minst én kant av området ligger på øyas omriss).
--   Læreren    Pirater kan skrus av når runden startes (rounds.pirates, på som standard).
--
-- Tallene står samlet i moc_pirate_settings, så de er enkle å justere etter at vi har prøvd det i en runde.
--
-- Slik går de 5 sekundene: pg_cron starter bare jobber hvert minutt, og et varsel synes ikke for klientene før
-- transaksjonen er ferdig. Derfor er det to jobber som starter samtidig hvert minutt:
--   moc-pirater          legger inn varselet og når piratene skal gå i land (round_pirate_landings), og er ferdig
--   moc-pirater-land     venter til tidspunktet, og lar piratene gå i land i en egen transaksjon
-- moc-pirater tar også landinger som av en eller annen grunn ikke ble gjennomført, så ingen blir hengende.
--
-- Kjøres i SQL Editor på en database som allerede har spill-sabotasje.sql, rett før den nye Edge Function
-- (administrer-spillere) og frontenden publiseres. Kan kjøres midt i en runde: runder som pågår, får pirater.

begin;

-- Kystområdene, fra scripts/lag-kart.mjs. Stengte områder er aldri med.
alter table public.regions add column coastal boolean not null default false;
update public.regions set coastal = true where id in (
  'global-maximum', 'mount-vertex', 'slope-pass', 'trig-valley', 'exponent-heights', 'base-camp', 'zero-power-point',
  'abc-harbor', 'perfect-square-cove', 'dunes-of-x', 'parenthesis-canyon', 'factor-sands', 'numerator-marsh',
  'improper-mire', 'balance-fields'
);

-- Læreren kan skru av piratene når runden startes
alter table public.rounds add column pirates boolean not null default true;

-- Når piratene tok området, eller null når de ikke holder det. Klokka for spredningen starter her.
alter table public.round_regions add column pirates_since timestamptz;

-- Området piratene kom fra når de sprer seg over land. Null når de kommer fra havet.
alter table public.round_events add column source_region_id text;

-- Piratangrep som er varslet, men ikke gjennomført ennå. Bare for serveren: varselet ligger i round_events.
create table public.round_pirate_landings (
  round_id uuid not null,
  region_id text not null,
  source_region_id text,
  lands_at timestamptz not null,
  primary key (round_id, region_id),
  foreign key (round_id, region_id) references public.round_regions (round_id, region_id) on delete cascade
);

alter table public.round_pirate_landings enable row level security;
revoke all on public.round_pirate_landings from anon, authenticated;
grant all on public.round_pirate_landings to service_role;

-- Tallene for piratene
create function public.moc_pirate_settings()
returns table (
  -- Ingen pirater de første og de siste minuttene av runden
  quiet_start interval,
  quiet_end interval,
  -- Sjansen for et nytt angrep fra havet hvert minutt. 0,2 gir i snitt ett angrep hvert 5. minutt.
  chance numeric,
  -- Hvor lenge piratene holder et område før de rykker fram til et naboområde
  spread_after interval,
  -- Nedtellingen før piratene går i land
  countdown interval,
  -- Gull til klanen som jager piratene, delt på medlemmene
  reward integer
)
language sql
immutable
set search_path = ''
as $$
  select interval '3 minutes', interval '2 minutes', 0.2, interval '3 minutes', interval '5 seconds', 10
$$;

-- Antall piratforsvarere når piratene tar et område. Litt flere enn det som stod der, men minst tre firedeler av
-- et vanlig klanområde i runden og høyst det dobbelte, så det koster noe å ta det tilbake, men ikke er umulig.
create function public.moc_pirate_defenders(p_round uuid, p_defenders integer)
returns integer
language sql
stable
set search_path = ''
as $$
  select greatest(
    15,
    ceil(coalesce(snitt, 0) * 0.75)::integer,
    least(ceil(p_defenders * 1.25)::integer + 5, ceil(coalesce(snitt, 0) * 2)::integer)
  )
  from (
    select avg(defenders) as snitt from public.round_regions where round_id = p_round and clan_id is not null
  ) s
$$;

-- Lar piratene gå i land der nedtellingen er ute. Bruker clock_timestamp(), fordi moc-pirater-land venter i samme
-- transaksjon før den kaller denne, og now() da er tidspunktet jobben startet.
create function public.moc_pirates_land_due()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_landing public.round_pirate_landings;
  v_defenders integer;
  v_pirates_since timestamptz;
  v_region_name text;
  v_source_name text;
  v_now timestamptz;
begin
  for v_landing in
    delete from public.round_pirate_landings where lands_at <= clock_timestamp() returning *
  loop
    -- Runden kan ha sluttet under nedtellingen
    continue when not exists (
      select 1 from public.rounds where id = v_landing.round_id and ends_at > clock_timestamp()
    );

    -- Låser områdene i fast rekkefølge, som moc_nuke, så de ikke venter på hverandre for alltid
    perform 1 from public.round_regions
      where round_id = v_landing.round_id
        and (region_id = v_landing.region_id or region_id = v_landing.source_region_id)
      order by region_id
      for update;

    select name into v_region_name from public.regions where id = v_landing.region_id;
    v_now := clock_timestamp();

    if v_landing.source_region_id is not null then
      select g.name, rr.pirates_since into v_source_name, v_pirates_since
        from public.round_regions rr join public.regions g on g.id = rr.region_id
        where rr.round_id = v_landing.round_id and rr.region_id = v_landing.source_region_id;
      -- Klanene rakk å jage piratene under nedtellingen
      if v_pirates_since is null then
        insert into public.round_events (round_id, message, created_at)
          values (v_landing.round_id, 'Piratene ble jaget fra ' || v_source_name || ' før de rakk å rykke fram.', v_now);
        continue;
      end if;
    end if;

    select public.moc_pirate_defenders(v_landing.round_id, defenders) into v_defenders
      from public.round_regions where round_id = v_landing.round_id and region_id = v_landing.region_id;

    -- Triggerne gir den forrige eieren kontrollpoengene og fjerner missilforsvaret
    update public.round_regions set clan_id = null, defenders = v_defenders, pirates_since = v_now
      where round_id = v_landing.round_id and region_id = v_landing.region_id;

    if v_landing.source_region_id is null then
      insert into public.round_events (round_id, message, effect, region_id, created_at)
        values (v_landing.round_id, 'Pirater har gått i land på ' || v_region_name || '!', 'pirater', v_landing.region_id, v_now);
    else
      -- Klokka starter på nytt for begge områdene
      update public.round_regions set pirates_since = v_now
        where round_id = v_landing.round_id and region_id = v_landing.source_region_id;
      insert into public.round_events (round_id, message, effect, region_id, source_region_id, created_at)
        values (
          v_landing.round_id,
          'Piratene rykker fram fra ' || v_source_name || ' til ' || v_region_name || '!',
          'pirater',
          v_landing.region_id,
          v_landing.source_region_id,
          v_now
        );
    end if;
  end loop;
end;
$$;

-- Jobben moc-pirater, hvert minutt: varsler nye piratangrep. Høyst ett varsel per runde hvert minutt, og
-- spredning går foran nye angrep fra havet.
create function public.moc_pirates_warn()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_settings record;
  v_round uuid;
  v_source text;
  v_target text;
  v_source_name text;
  v_target_name text;
begin
  select * into v_settings from public.moc_pirate_settings();

  -- Landinger som ikke ble gjennomført av moc-pirater-land
  perform public.moc_pirates_land_due();

  for v_round in
    select id from public.rounds
      where pirates
        and started_at < now() - v_settings.quiet_start
        and ends_at > now() + v_settings.quiet_end
        and not exists (select 1 from public.round_pirate_landings l where l.round_id = rounds.id)
  loop
    v_source := null;
    v_target := null;

    -- Piratene som har holdt et område lengst, rykker fram til et tilfeldig naboområde de ikke holder
    select rr.region_id, n.region_id into v_source, v_target
      from public.round_regions rr
      join public.regions g on g.id = rr.region_id
      join public.round_regions n on n.round_id = rr.round_id and n.region_id = any (g.neighbors)
      where rr.round_id = v_round
        and rr.pirates_since <= now() - v_settings.spread_after
        and n.pirates_since is null
      order by rr.pirates_since, random()
      limit 1;

    -- Ellers kommer det av og til nye pirater fra havet
    if v_target is null and random() < v_settings.chance then
      select rr.region_id into v_target
        from public.round_regions rr join public.regions g on g.id = rr.region_id
        where rr.round_id = v_round and g.coastal and not g.locked and rr.pirates_since is null
        order by random()
        limit 1;
    end if;

    continue when v_target is null;

    insert into public.round_pirate_landings (round_id, region_id, source_region_id, lands_at)
      values (v_round, v_target, v_source, clock_timestamp() + v_settings.countdown);

    select name into v_target_name from public.regions where id = v_target;
    if v_source is null then
      insert into public.round_events (round_id, message, effect, region_id)
        values (v_round, 'Piratangrep! Et piratskip styrer mot ' || v_target_name || '.', 'pirater_varsel', v_target);
    else
      select name into v_source_name from public.regions where id = v_source;
      insert into public.round_events (round_id, message, effect, region_id, source_region_id)
        values (
          v_round,
          'Piratangrep! Piratene i ' || v_source_name || ' gjør seg klare til å rykke fram mot ' || v_target_name || '.',
          'pirater_varsel',
          v_target,
          v_source
        );
    end if;
  end loop;
end;
$$;

-- Jobben moc-pirater-land, hvert minutt: venter på varslene fra moc-pirater, som starter samtidig, og lar piratene gå
-- i land når nedtellingen er ute. Avslutter med en gang landingen er gjort, så områdene ikke holdes låst.
create function public.moc_pirates_land()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_next timestamptz;
begin
  -- Gir moc-pirater tid til å bli ferdig
  perform pg_sleep(2);
  select min(lands_at) into v_next from public.round_pirate_landings;
  if v_next is null or v_next > clock_timestamp() + interval '15 seconds' then
    return;
  end if;
  perform pg_sleep(greatest(extract(epoch from v_next - clock_timestamp()), 0));
  perform public.moc_pirates_land_due();
end;
$$;

-- Starter en ny runde i rommet, som før. p_pirates skrur piratene av eller på for runden.
drop function public.moc_start_round(uuid, integer, text[]);

create function public.moc_start_round(
  p_room uuid,
  p_minutes integer,
  p_topics text[] default null,
  p_pirates boolean default true
)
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
  insert into public.rounds (room_id, ends_at, topics, pirates)
    values (p_room, now() + make_interval(mins => p_minutes), p_topics, coalesce(p_pirates, true))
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

  -- Antall spillere i hver klan ligger fast gjennom runden
  insert into public.round_clans (round_id, clan_id, players)
    select v_round, clan_id, count(*) from public.players
      where room_id = p_room and clan_id is not null
      group by clan_id;

  insert into public.round_events (round_id, message) values (v_round, 'Runden har startet!');
  return v_round;
end;
$$;

-- Som før, men klanen som tar et pirat-område, jager piratene og får en liten gull-belønning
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
  v_reward integer;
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
    update public.round_regions set clan_id = v_clan, defenders = p_soldiers - v_strength, pirates_since = null
      where round_id = v_round and region_id = p_region;

    if v_target.pirates_since is not null then
      -- Belønningen deles likt på medlemmene og rundes opp, som skatten
      select reward into v_reward from public.moc_pirate_settings();
      with medlemmer as (
        select s.player_id, count(*) over () as antall
          from public.player_stats s join public.players p on p.id = s.player_id
          where s.round_id = v_round and p.clan_id = v_clan
      )
      update public.player_stats s set gold = s.gold + ceil(v_reward::numeric / m.antall)::integer
        from medlemmer m
        where s.round_id = v_round and s.player_id = m.player_id;
      insert into public.round_events (round_id, message, effect, region_id, clan_id)
        values (
          v_round,
          v_clan_name || ' jaget piratene fra ' || v_region.name || ' og fant ' || v_reward || ' gull! (' || v_username || ')',
          'pirater_jaget',
          p_region,
          v_clan
        );
    else
      insert into public.round_events (round_id, message)
        values (v_round, v_clan_name || ' erobret ' || v_region.name || ' (' || v_username || ')');
    end if;

    update public.player_stats set regions_captured = regions_captured + 1
      where round_id = v_round and player_id = p_player
      returning * into v_stats;
  else
    update public.round_regions
      set defenders = greatest(defenders - floor(p_soldiers / v_region.defense)::integer, 0)
      where round_id = v_round and region_id = p_region;
    insert into public.round_events (round_id, message)
      values (
        v_round,
        v_clan_name || ' angrep ' || v_region.name
          || case when v_target.pirates_since is not null then ', men piratene holdt stand' else ', men forsvaret holdt' end
      );
  end if;

  return jsonb_build_object('erobret', v_captured, 'pirater', v_captured and v_target.pirates_since is not null, 'status', to_jsonb(v_stats));
end;
$$;

-- Som før, men en nuke fjerner også piratene. Den gir ingen belønning.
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
    update public.round_regions set clan_id = null, defenders = 0, pirates_since = null
      where round_id = v_round and region_id = p_region;
    -- Gjelder alle naboene, også dem klanen som sendte nuken selv eier
    update public.round_regions set defenders = floor(defenders * 0.5)::integer
      where round_id = v_round and region_id = any (v_neighbors);
    update public.player_stats set nukes_hit = nukes_hit + 1
      where round_id = v_round and player_id = p_player
      returning * into v_stats;
    insert into public.round_events (round_id, message, effect, region_id)
      values (
        v_round,
        v_clan_name || ' nuket ' || v_region_name || ' (' || v_username || '). Naboene mistet halvparten av troppene.'
          || case when v_target.pirates_since is not null then ' Piratene er borte.' else '' end,
        'nuke_hit',
        p_region
      );
  end if;

  return jsonb_build_object('avskutt', v_intercepted, 'status', to_jsonb(v_stats));
end;
$$;

-- Bare Edge Functions og pg_cron får kalle funksjonene
revoke execute on function
  public.moc_start_round(uuid, integer, text[], boolean), public.moc_pirate_settings(),
  public.moc_pirate_defenders(uuid, integer), public.moc_pirates_land_due(), public.moc_pirates_warn(),
  public.moc_pirates_land()
from public, anon, authenticated;

grant execute on function
  public.moc_start_round(uuid, integer, text[], boolean), public.moc_pirate_settings(),
  public.moc_pirate_defenders(uuid, integer), public.moc_pirates_land_due(), public.moc_pirates_warn(),
  public.moc_pirates_land()
to service_role;

select cron.schedule('moc-pirater', '* * * * *', 'select public.moc_pirates_warn()');
select cron.schedule('moc-pirater-land', '* * * * *', 'select public.moc_pirates_land()');

commit;
