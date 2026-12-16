-- Spilloppsettet til Math of Clans. Kjøres i SQL Editor etter schema.sql, og deretter spill-kart.sql.

create table public.clans (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  name text not null,
  color text not null
);

alter table public.players
  add column clan_id uuid references public.clans (id) on delete set null,
  add column in_next_round boolean not null default true;

create table public.regions (
  id text primary key,
  name text not null,
  topic text,
  defense numeric not null default 1,
  start_defenders integer not null default 0,
  locked boolean not null default false,
  -- Kystområde: minst én kant ligger på øyas omriss (scripts/lag-kart.mjs). Der kan pirater gå i land.
  coastal boolean not null default false,
  start_order integer unique,
  neighbors text[] not null default '{}'
);

-- Hvert rom har sin egen runde, så flere rom kan spille samtidig
create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  -- Temaene oppgavene trekkes fra. Null betyr alle.
  topics text[],
  -- Om pirater kan gå i land i runden. Læreren velger når runden startes.
  pirates boolean not null default true,
  -- Demorunde med boter. Arkiveres ikke i player_history.
  is_demo boolean not null default false
);

create table public.round_regions (
  round_id uuid not null references public.rounds (id) on delete cascade,
  region_id text not null references public.regions (id) on delete cascade,
  clan_id uuid references public.clans (id) on delete set null,
  defenders integer not null,
  -- Når klanen tok området. Brukes til kontrollpoengene.
  owned_since timestamptz not null default now(),
  -- Når piratene tok området, eller null når de ikke holder det. Klokka for spredningen starter her.
  pirates_since timestamptz,
  primary key (round_id, region_id)
);

create table public.player_stats (
  round_id uuid not null references public.rounds (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  soldiers integer not null default 0,
  gold integer not null default 0,
  correct integer not null default 0,
  wrong integer not null default 0,
  -- Poeng for riktige svar, vektet etter nivået på oppgaven: 1, 2 eller 3 per riktige svar
  points integer not null default 0,
  cooldown_until timestamptz,
  -- Tellere til utmerkelsene når runden er over: områder spilleren har erobret med et angrep
  regions_captured integer not null default 0,
  -- Nukes som traff. Nukes som ble skutt ned av missilforsvar, teller ikke.
  nukes_hit integer not null default 0,
  -- Soldater spilleren har flyttet inn i klanens egne områder
  soldiers_fortified integer not null default 0,
  primary key (round_id, player_id)
);

-- Inneholder fasit, så klientene får aldri lese denne
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  topic text not null,
  level integer not null,
  answer jsonb not null,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.tasks (player_id, answered_at);

create table public.round_events (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds (id) on delete cascade,
  message text not null,
  -- Forteller klientene hvilken animasjon de skal vise på kartet, og hvor
  effect text,
  region_id text,
  -- Klanen hendelsen gjelder, så klientene kan vise animasjonen over alle områdene til klanen
  clan_id uuid references public.clans (id) on delete set null,
  -- Området piratene kom fra når de sprer seg over land. Null når de kommer fra havet.
  source_region_id text,
  created_at timestamptz not null default now()
);
create index on public.round_events (round_id, created_at desc);

-- Tilgang: innloggede kan lese spilltilstanden i sitt eget rom. All skriving går via Edge Functions.
alter table public.clans enable row level security;
alter table public.regions enable row level security;
alter table public.rounds enable row level security;
alter table public.round_regions enable row level security;
alter table public.player_stats enable row level security;
alter table public.tasks enable row level security;
alter table public.round_events enable row level security;

create policy "Innloggede leser" on public.regions for select to authenticated using (true);

create policy "Eget rom, hovedadmin ser alle" on public.clans for select to authenticated
  using (public.is_admin() or room_id = (select public.moc_my_room()));
create policy "Eget rom, hovedadmin ser alle" on public.rounds for select to authenticated
  using (public.is_admin() or room_id = (select public.moc_my_room()));

-- Følger tilgangen til runden: underspørringen gir bare treff på runder den innloggede får lese
create policy "Runder i eget rom" on public.round_regions for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id));
create policy "Runder i eget rom" on public.player_stats for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id));
create policy "Runder i eget rom" on public.round_events for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id));

revoke all on
  public.clans, public.regions, public.rounds, public.round_regions,
  public.player_stats, public.tasks, public.round_events
from anon, authenticated;

grant select on
  public.clans, public.regions, public.rounds, public.round_regions,
  public.player_stats, public.round_events
to authenticated;

grant all on
  public.clans, public.regions, public.rounds, public.round_regions,
  public.player_stats, public.tasks, public.round_events
to service_role;

alter publication supabase_realtime add table public.rounds, public.round_regions, public.round_events;

-- Klaner med færre spillere får litt flere soldater og mer gull per riktige svar (se moc_answer).
-- Antall spillere i hver klan da runden startet. Faktoren er det største antallet i runden delt på antallet her.
create table public.round_clans (
  round_id uuid not null references public.rounds (id) on delete cascade,
  clan_id uuid not null references public.clans (id) on delete cascade,
  players integer not null check (players > 0),
  primary key (round_id, clan_id)
);

alter table public.round_clans enable row level security;

create policy "Runder i eget rom" on public.round_clans for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id));

revoke all on public.round_clans from anon, authenticated;
grant select on public.round_clans to authenticated;
grant all on public.round_clans to service_role;

-- Runden som pågår i rommet til spilleren, eller null
create function public.moc_active_round(p_player uuid)
returns uuid
language sql
stable
set search_path = ''
as $$
  select r.id from public.rounds r
    join public.players p on p.room_id = r.room_id
    where p.id = p_player and r.ends_at > now()
$$;

-- Starter en ny runde i rommet. Forrige runde i rommet slettes. Andre rom berøres ikke.
-- p_topics er temaene oppgavene skal trekkes fra. Null betyr alle. p_pirates skrur piratene av eller på for runden.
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

create function public.moc_end_round(p_room uuid)
returns void
language sql
set search_path = ''
as $$
  update public.rounds set ends_at = now() where room_id = p_room and ends_at > now();
$$;

-- «Vis lagene»: sletter rommets runder mellom to runder, så spillerne ser de nye lagene i stedet for forrige runde.
-- teams_shown_at endres også, så spillerne henter lagene på nytt selv om det ikke fantes noen runde å slette.
create function public.moc_show_teams(p_room uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  -- Samme lås som moc_start_round, så knappene ikke kan gå i beina på hverandre
  perform 1 from public.rooms where id = p_room for update;
  if not found then
    raise exception 'Fant ikke rommet.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.rounds where room_id = p_room and ends_at > now()) then
    raise exception 'Lagene kan ikke vises mens en runde pågår.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.clans where room_id = p_room) then
    raise exception 'Fordel spillerne på klaner først.' using errcode = 'P0001';
  end if;

  delete from public.rounds where room_id = p_room;
  update public.rooms set teams_shown_at = now() where id = p_room;
end;
$$;

-- Registrerer et svar. Bare ubesvarte oppgaver teller, så samme svar kan ikke sendes inn to ganger.
create function public.moc_answer(p_player uuid, p_task uuid, p_correct boolean)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_task public.tasks;
  v_clan uuid;
  v_soldiers integer := 0;
  v_gold integer := 0;
  v_bonus boolean := false;
  v_players integer;
  v_largest integer;
  v_factor numeric := 1;
  v_stats public.player_stats;
begin
  update public.tasks t set answered_at = now()
    from public.rounds r
    where t.id = p_task and t.player_id = p_player and t.answered_at is null
      and r.id = t.round_id and r.ends_at > now()
    returning t.* into v_task;
  if not found then
    raise exception 'Oppgaven er ikke lenger aktiv.' using errcode = 'P0001';
  end if;

  if p_correct then
    select clan_id into v_clan from public.players where id = p_player;
    v_soldiers := case v_task.level when 1 then 4 when 2 then 16 else 60 end;
    v_gold := case v_task.level when 1 then 2 when 2 then 8 else 30 end;

    -- Klaner som holder et område med dette temaet, får 50 % ekstra
    select exists (
      select 1 from public.round_regions rr
      join public.regions g on g.id = rr.region_id
      where rr.round_id = v_task.round_id and rr.clan_id = v_clan and g.topic = v_task.topic
    ) into v_bonus;
    if v_bonus then
      v_factor := 1.5;
    end if;

    -- Klaner med færre spillere enn de største får største klan / denne klanen, f.eks. 4/3 for en klan på 3
    -- når de største har 4. Skatten endres ikke, den deles allerede på medlemmene.
    select rc.players, (select max(players) from public.round_clans where round_id = v_task.round_id)
      into v_players, v_largest
      from public.round_clans rc
      where rc.round_id = v_task.round_id and rc.clan_id = v_clan;

    -- Ganger før det deles, så f.eks. 30 × 5/3 blir nøyaktig 50 og ikke 50,000…1, som ville blitt rundet opp til 51
    if v_players is not null then
      v_soldiers := ceil(v_soldiers * v_factor * v_largest / v_players);
      v_gold := ceil(v_gold * v_factor * v_largest / v_players);
    else
      v_soldiers := ceil(v_soldiers * v_factor);
      v_gold := ceil(v_gold * v_factor);
    end if;

    insert into public.player_stats (round_id, player_id, soldiers, gold, correct, points)
      values (v_task.round_id, p_player, v_soldiers, v_gold, 1, v_task.level)
      on conflict (round_id, player_id) do update set
        soldiers = public.player_stats.soldiers + excluded.soldiers,
        gold = public.player_stats.gold + excluded.gold,
        correct = public.player_stats.correct + 1,
        points = public.player_stats.points + excluded.points
      returning * into v_stats;
  else
    insert into public.player_stats (round_id, player_id, wrong, cooldown_until)
      values (v_task.round_id, p_player, 1, now() + interval '10 seconds')
      on conflict (round_id, player_id) do update set
        wrong = public.player_stats.wrong + 1,
        cooldown_until = excluded.cooldown_until
      returning * into v_stats;
  end if;

  return jsonb_build_object(
    'soldater', v_soldiers,
    'gull', v_gold,
    'bonus', v_bonus,
    -- Størrelsesfaktoren til klanen, f.eks. 1.33. Null for de største klanene og ved feil svar.
    'klanbonus', case when v_players < v_largest then round(v_largest::numeric / v_players, 2) end,
    'status', to_jsonb(v_stats)
  );
end;
$$;

-- Angriper et område med egne soldater. Terrengbonusen gjør at forsvarerne teller mer.
-- Klanen som tar et pirat-område, jager piratene og får en liten gull-belønning (se pirater nederst).
create function public.moc_attack(p_player uuid, p_region text, p_soldiers integer)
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

-- Flytter egne soldater inn i et av klanens områder, der de blir forsvarere.
create function public.moc_fortify(p_player uuid, p_region text, p_soldiers integer)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_round uuid;
  v_clan uuid;
  v_stats public.player_stats;
begin
  v_round := public.moc_active_round(p_player);
  if v_round is null then
    raise exception 'Ingen runde er i gang.' using errcode = 'P0001';
  end if;
  select clan_id into v_clan from public.players where id = p_player;
  if p_soldiers is null or p_soldiers < 1 then
    raise exception 'Du må sende minst én soldat.' using errcode = 'P0001';
  end if;

  update public.player_stats
    set soldiers = soldiers - p_soldiers, soldiers_fortified = soldiers_fortified + p_soldiers
    where round_id = v_round and player_id = p_player and soldiers >= p_soldiers
    returning * into v_stats;
  if not found then
    raise exception 'Du har ikke nok soldater.' using errcode = 'P0001';
  end if;

  update public.round_regions set defenders = defenders + p_soldiers
    where round_id = v_round and region_id = p_region and clan_id = v_clan;
  if not found then
    raise exception 'Området tilhører ikke klanen din.' using errcode = 'P0001';
  end if;

  return jsonb_build_object('status', to_jsonb(v_stats));
end;
$$;

-- Funksjonene stoler på spiller-id-en de får, så bare Edge Functions får kalle dem
revoke execute on function
  public.moc_active_round(uuid), public.moc_start_round(uuid, integer, text[], boolean), public.moc_end_round(uuid),
  public.moc_show_teams(uuid),
  public.moc_answer(uuid, uuid, boolean), public.moc_attack(uuid, text, integer),
  public.moc_fortify(uuid, text, integer)
from public, anon, authenticated;

grant execute on function
  public.moc_active_round(uuid), public.moc_start_round(uuid, integer, text[], boolean), public.moc_end_round(uuid),
  public.moc_show_teams(uuid),
  public.moc_answer(uuid, uuid, boolean), public.moc_attack(uuid, text, integer),
  public.moc_fortify(uuid, text, integer)
to service_role;

-- Butikken: kjøp soldater, nuke et område eller legg missilforsvar på et eget område.

-- Skal være hemmelig for motstanderne, så dette kan ikke være en kolonne i round_regions. Tabellen
-- legges heller ikke i sanntidspublikasjonen, fordi slettinger der sendes til alle uavhengig av RLS.
create table public.round_missile_defenses (
  round_id uuid not null,
  region_id text not null,
  clan_id uuid not null references public.clans (id) on delete cascade,
  primary key (round_id, region_id),
  foreign key (round_id, region_id) references public.round_regions (round_id, region_id) on delete cascade
);

alter table public.round_missile_defenses enable row level security;

create policy "Klanen ser sitt eget forsvar" on public.round_missile_defenses
  for select to authenticated
  using (clan_id = (select p.clan_id from public.players p where p.id = auth.uid()));

revoke all on public.round_missile_defenses from anon, authenticated;
grant select on public.round_missile_defenses to authenticated;
grant all on public.round_missile_defenses to service_role;

-- Missilforsvaret følger ikke med når området bytter eier
create function public.moc_remove_lost_defense()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  delete from public.round_missile_defenses
    where round_id = new.round_id and region_id = new.region_id;
  return null;
end;
$$;

create trigger moc_remove_lost_defense
  after update of clan_id on public.round_regions
  for each row
  when (old.clan_id is distinct from new.clan_id)
  execute function public.moc_remove_lost_defense();

-- Kjøper soldater med gull. Prisen er 3 gull per soldat, så dette lønner seg bare i nødstilfeller.
create function public.moc_buy_soldiers(p_player uuid, p_soldiers integer)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_round uuid;
  v_stats public.player_stats;
begin
  v_round := public.moc_active_round(p_player);
  if v_round is null then
    raise exception 'Ingen runde er i gang.' using errcode = 'P0001';
  end if;
  if p_soldiers is null or p_soldiers < 1 or p_soldiers > 1000 then
    raise exception 'Ugyldig antall soldater.' using errcode = 'P0001';
  end if;

  update public.player_stats set gold = gold - p_soldiers * 3, soldiers = soldiers + p_soldiers
    where round_id = v_round and player_id = p_player and gold >= p_soldiers * 3
    returning * into v_stats;
  if not found then
    raise exception 'Du har ikke nok gull.' using errcode = 'P0001';
  end if;

  return jsonb_build_object('status', to_jsonb(v_stats));
end;
$$;

-- Nuker et område for 150 gull. Rekker over hele kartet, men et missilforsvar skyter den ned og brukes opp.
-- Et treff gjør området nøytralt uten tropper, og naboområdene mister halvparten av troppene. Fjerner også pirater.
create function public.moc_nuke(p_player uuid, p_region text)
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

-- Legger missilforsvar på et av klanens områder for 100 gull. Gir ingen hendelse, siden det skal være hemmelig.
create function public.moc_missile_defense(p_player uuid, p_region text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_round uuid;
  v_clan uuid;
  v_stats public.player_stats;
begin
  v_round := public.moc_active_round(p_player);
  if v_round is null then
    raise exception 'Ingen runde er i gang.' using errcode = 'P0001';
  end if;
  select clan_id into v_clan from public.players where id = p_player;
  if v_clan is null then
    raise exception 'Du er ikke med i en klan.' using errcode = 'P0001';
  end if;

  update public.player_stats set gold = gold - 100
    where round_id = v_round and player_id = p_player and gold >= 100
    returning * into v_stats;
  if not found then
    raise exception 'Du har ikke nok gull.' using errcode = 'P0001';
  end if;

  perform 1 from public.round_regions
    where round_id = v_round and region_id = p_region and clan_id = v_clan for update;
  if not found then
    raise exception 'Området tilhører ikke klanen din.' using errcode = 'P0001';
  end if;

  insert into public.round_missile_defenses (round_id, region_id, clan_id)
    values (v_round, p_region, v_clan)
    on conflict (round_id, region_id) do nothing;
  if not found then
    raise exception 'Området har allerede missilforsvar.' using errcode = 'P0001';
  end if;

  return jsonb_build_object('status', to_jsonb(v_stats));
end;
$$;

-- Funksjonene stoler på spiller-id-en de får, så bare Edge Functions får kalle dem
revoke execute on function
  public.moc_buy_soldiers(uuid, integer), public.moc_nuke(uuid, text), public.moc_missile_defense(uuid, text)
from public, anon, authenticated;

grant execute on function
  public.moc_buy_soldiers(uuid, integer), public.moc_nuke(uuid, text), public.moc_missile_defense(uuid, text)
to service_role;

-- Kontrollpoeng: klanen får 1 poeng per minutt for hvert område den eier. Vinneren er klanen med flest poeng,
-- så det lønner seg å ta områder tidlig og holde dem, ikke å spare soldatene til slutten.
-- Tiden for områdene en klan eier nå, regnes ut av owned_since. Når et område bytter eier, flyttes tiden hit.
create table public.round_scores (
  round_id uuid not null references public.rounds (id) on delete cascade,
  clan_id uuid not null references public.clans (id) on delete cascade,
  seconds numeric not null default 0,
  primary key (round_id, clan_id)
);

alter table public.round_scores enable row level security;

create policy "Runder i eget rom" on public.round_scores for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id));

revoke all on public.round_scores from anon, authenticated;
grant select on public.round_scores to authenticated;
grant all on public.round_scores to service_role;

alter publication supabase_realtime add table public.round_scores;

-- Gir den forrige eieren tiden den holdt området, og starter klokka på nytt for den nye.
-- Tid etter at runden er slutt, teller ikke. Hoppes over når klanen selv slettes, for da finnes den ikke lenger.
create function public.moc_credit_holding()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_seconds numeric;
begin
  if old.clan_id is not null and exists (select 1 from public.clans where id = old.clan_id) then
    select extract(epoch from least(now(), r.ends_at) - old.owned_since) into v_seconds
      from public.rounds r where r.id = old.round_id;
    if v_seconds > 0 then
      insert into public.round_scores (round_id, clan_id, seconds)
        values (old.round_id, old.clan_id, v_seconds)
        on conflict (round_id, clan_id) do update set seconds = public.round_scores.seconds + excluded.seconds;
    end if;
  end if;
  new.owned_since := now();
  return new;
end;
$$;

create trigger moc_credit_holding
  before update of clan_id on public.round_regions
  for each row
  when (old.clan_id is distinct from new.clan_id)
  execute function public.moc_credit_holding();

-- Skatt: hvert minutt gir hvert område 2 gull til klanen som eier det, delt likt på medlemmene og rundet opp.
-- Runder som nettopp har startet, hoppes over, så den første skatten ikke kommer etter bare noen sekunder.
create function public.moc_collect_tax()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_round uuid;
  v_message text;
begin
  for v_round in
    select id from public.rounds where ends_at > now() and started_at < now() - interval '30 seconds'
  loop
    with eiere as (
      select clan_id, count(*) as omrader from public.round_regions
        where round_id = v_round and clan_id is not null
        group by clan_id
    ), medlemmer as (
      select s.player_id, p.clan_id, count(*) over (partition by p.clan_id) as antall
        from public.player_stats s join public.players p on p.id = s.player_id
        where s.round_id = v_round and p.clan_id is not null
    ), andeler as (
      select m.player_id, m.clan_id, ceil(2.0 * e.omrader / m.antall)::integer as gull
        from medlemmer m join eiere e on e.clan_id = m.clan_id
    ), utbetalt as (
      update public.player_stats s set gold = s.gold + a.gull
        from andeler a
        where s.round_id = v_round and s.player_id = a.player_id
        returning a.clan_id, a.gull
    )
    select string_agg(c.name || ' ' || u.gull || ' gull hver', ', ' order by u.gull desc, c.name)
      into v_message
      from (select distinct clan_id, gull from utbetalt) u
      join public.clans c on c.id = u.clan_id;

    if v_message is not null then
      insert into public.round_events (round_id, message, effect)
        values (v_round, 'Skatt for områdene: ' || v_message, 'skatt');
    end if;
  end loop;
end;
$$;

revoke execute on function public.moc_collect_tax() from public, anon, authenticated;
grant execute on function public.moc_collect_tax() to service_role;

create extension if not exists pg_cron;
select cron.schedule('moc-skatt', '* * * * *', 'select public.moc_collect_tax()');

-- Styrketall per spiller, så «Fordel på klaner» kan lage jevne klaner. Statistikken tas vare på når en runde
-- slettes (moc_start_round sletter forrige runde i rommet), så den overlever fra runde til runde.

-- Én rad per spiller per runde spilleren svarte på noe i. Runden selv er slettet, så round_id er ikke en fremmednøkkel.
-- Historikken følger spilleren og slettes sammen med den.
create table public.player_history (
  player_id uuid not null references public.players (id) on delete cascade,
  round_id uuid not null,
  played_at timestamptz not null,
  minutes numeric not null,
  correct integer not null,
  wrong integer not null,
  points integer not null,
  topics text[],
  primary key (player_id, round_id)
);
create index on public.player_history (player_id, played_at desc);

alter table public.player_history enable row level security;

-- Spillerne skal ikke se andres statistikk, så her gjelder ikke regelen for players (eget rom)
create policy "Læreren ser historikken i rommet sitt, hovedadmin ser alle"
  on public.player_history for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.players p
      join public.rooms r on r.id = p.room_id
      where p.id = player_id and r.owner_id = auth.uid()
    )
  );

revoke all on public.player_history from anon, authenticated;
grant select on public.player_history to authenticated;
grant all on public.player_history to service_role;

-- Lagrer statistikken fra runden før den slettes. player_stats slettes etterpå av on delete cascade, så den finnes
-- fortsatt her. Spillere som ikke svarte på noe, var trolig ikke til stede, og telles ikke. Demorunder arkiveres ikke.
create function public.moc_archive_round()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.is_demo then
    return old;
  end if;
  insert into public.player_history (player_id, round_id, played_at, minutes, correct, wrong, points, topics)
    select s.player_id, old.id, old.started_at,
      greatest(extract(epoch from least(old.ends_at, now()) - old.started_at) / 60, 0),
      s.correct, s.wrong, s.points, old.topics
    from public.player_stats s
    where s.round_id = old.id and s.correct + s.wrong > 0
    on conflict do nothing;
  return old;
end;
$$;

create trigger moc_archive_round
  before delete on public.rounds
  for each row
  execute function public.moc_archive_round();

-- Styrken til hver spiller i rommet: vektede poeng per minutt i de fem siste rundene spilleren svarte på noe i.
-- Per minutt, så lange og korte runder kan sammenlignes. Spillere uten historikk får medianen av de andre i rommet
-- (estimated = true), eller 1 hvis ingen i rommet har historikk.
create function public.moc_player_strengths(p_room uuid)
returns table (player_id uuid, strength numeric, rounds integer, estimated boolean)
language sql
stable
set search_path = ''
as $$
  with runder as (
    select h.player_id as spiller, h.played_at as tid, h.minutes as minutter, h.points as poeng
      from public.player_history h
      join public.players p on p.id = h.player_id
      where p.room_id = p_room
    union all
    -- Den siste runden i rommet er ikke slettet ennå, og ligger derfor ikke i historikken
    select s.player_id, r.started_at, extract(epoch from least(r.ends_at, now()) - r.started_at) / 60, s.points
      from public.player_stats s
      join public.rounds r on r.id = s.round_id
      where r.room_id = p_room and s.correct + s.wrong > 0
  ), nummerert as (
    select runder.*, row_number() over (partition by spiller order by tid desc) as nr from runder
  ), malt as (
    select spiller, sum(poeng) / nullif(sum(minutter), 0) as styrke, count(*)::integer as antall
      from nummerert
      where nr <= 5
      group by spiller
  ), median as (
    select percentile_cont(0.5) within group (order by styrke)::numeric as verdi from malt where styrke is not null
  )
  select p.id,
    round(coalesce(m.styrke, (select verdi from median), 1), 2),
    coalesce(m.antall, 0),
    m.styrke is null
  from public.players p
  left join malt m on m.spiller = p.id
  where p.room_id = p_room
$$;

revoke execute on function public.moc_player_strengths(uuid) from public, anon, authenticated;
grant execute on function public.moc_player_strengths(uuid) to service_role;

-- Samme tall for adminsiden: læreren får bare tallene for sitt eget rom, hovedadmin for alle. Andre får ingen rader.
create function public.moc_room_strengths(p_room uuid)
returns table (player_id uuid, strength numeric, rounds integer, estimated boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.moc_player_strengths(p_room)
    where public.is_admin() or exists (select 1 from public.rooms where id = p_room and owner_id = auth.uid())
$$;

revoke execute on function public.moc_room_strengths(uuid) from public, anon;
grant execute on function public.moc_room_strengths(uuid) to authenticated, service_role;

-- Sabotasje: læreren kan jevne ut en skjev kamp mens runden pågår. Inngrepene vises for spillerne som hendelser i
-- spillet, ikke som at læreren griper inn. Edge Function administrer-spillere sjekker at brukeren er lærer i rommet
-- eller hovedadmin.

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

-- Pirater: av og til går pirater i land på to tilfeldige kystområder samtidig og tar dem, uansett hvem som eier dem,
-- hvor mange forsvarere som står der og om områdene har missilforsvar. Hver runde med pirater får minst to slike
-- angrep. Klanene kan ta et område tilbake med et vanlig angrep og får en liten gull-belønning (moc_attack). Pirater
-- som ikke blir jaget, sprer seg sakte til naboområdene.
-- Hvert angrep varsles 5 sekunder før det skjer (round_events.effect = 'pirater_varsel'), så klientene kan vise en
-- nedtelling. pg_cron starter bare jobber hvert minutt, og et varsel synes ikke før transaksjonen er ferdig. Derfor
-- legger moc-pirater inn varselet, mens moc-pirater-land, som starter samtidig, venter og lar piratene gå i land.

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

create function public.moc_pirate_settings()
returns table (
  -- Ingen pirater de første og de siste minuttene av runden ...
  quiet_start interval,
  quiet_end interval,
  -- ... men aldri mer enn denne andelen av runden i hver ende, så også korte runder får pirater
  quiet_share numeric,
  -- Sjansen for et nytt angrep fra havet hvert minutt. 0,2 gir i snitt ett angrep hvert 5. minutt.
  chance numeric,
  -- Det samme i demorunder
  demo_chance numeric,
  -- Antall kystområder piratene går i land på i hvert angrep fra havet
  ships integer,
  -- Så mange angrep fra havet får hver runde med pirater, så sant runden er lang nok (jobben går bare hvert minutt)
  min_attacks integer,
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
  select interval '3 minutes', interval '2 minutes', 0.2, 0.2, 0.4, 2, 2, interval '3 minutes', interval '5 seconds', 10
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

-- Jobben moc-pirater, hvert minutt: varsler nye piratangrep. Høyst ett angrep per runde hvert minutt, og spredning går
-- foran nye angrep fra havet, med mindre runden ellers ikke rekker å få min_attacks angrep fra havet. Et angrep fra
-- havet rammer flere kystområder samtidig, med et varsel for hvert.
create function public.moc_pirates_warn()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_settings record;
  v_round record;
  v_quiet_start interval;
  v_quiet_end interval;
  v_chance numeric;
  v_checks_left integer;
  v_needed integer;
  v_source text;
  v_target text;
  v_source_name text;
  v_target_name text;
begin
  select * into v_settings from public.moc_pirate_settings();

  -- Landinger som ikke ble gjennomført av moc-pirater-land
  perform public.moc_pirates_land_due();

  for v_round in
    select r.id, r.started_at, r.ends_at, r.is_demo
      from public.rounds r
      where r.pirates
        and r.ends_at > now()
        and not exists (select 1 from public.round_pirate_landings l where l.round_id = r.id)
  loop
    v_quiet_start := least(v_settings.quiet_start, (v_round.ends_at - v_round.started_at) * v_settings.quiet_share);
    v_quiet_end := least(v_settings.quiet_end, (v_round.ends_at - v_round.started_at) * v_settings.quiet_share);
    continue when v_round.started_at > now() - v_quiet_start or v_round.ends_at < now() + v_quiet_end;

    -- Angrep fra havet runden mangler for å nå min_attacks. Varslene i et angrep legges inn i samme transaksjon, så de
    -- har samme created_at. Jobben går hvert minutt, så det er så mange muligheter igjen som det er hele minutter igjen
    -- av vinduet, pluss denne.
    select greatest(v_settings.min_attacks - count(distinct e.created_at), 0) into v_needed
      from public.round_events e
      where e.round_id = v_round.id and e.effect = 'pirater_varsel' and e.source_region_id is null;
    v_checks_left := greatest(floor(extract(epoch from v_round.ends_at - v_quiet_end - now()) / 60)::integer + 1, 1);

    -- Piratene som har holdt et område lengst, rykker fram til et tilfeldig naboområde de ikke holder. Hoppes over når
    -- runden trenger alle mulighetene som er igjen til angrep fra havet.
    v_source := null;
    v_target := null;
    if v_needed < v_checks_left then
      select rr.region_id, n.region_id into v_source, v_target
        from public.round_regions rr
        join public.regions g on g.id = rr.region_id
        join public.round_regions n on n.round_id = rr.round_id and n.region_id = any (g.neighbors)
        where rr.round_id = v_round.id
          and rr.pirates_since <= now() - v_settings.spread_after
          and n.pirates_since is null
        order by rr.pirates_since, random()
        limit 1;
    end if;

    if v_target is not null then
      insert into public.round_pirate_landings (round_id, region_id, source_region_id, lands_at)
        values (v_round.id, v_target, v_source, clock_timestamp() + v_settings.countdown);
      select name into v_source_name from public.regions where id = v_source;
      select name into v_target_name from public.regions where id = v_target;
      insert into public.round_events (round_id, message, effect, region_id, source_region_id)
        values (
          v_round.id,
          'Piratangrep! Piratene i ' || v_source_name || ' gjør seg klare til å rykke fram mot ' || v_target_name || '.',
          'pirater_varsel',
          v_target,
          v_source
        );
      continue;
    end if;

    -- Ellers kommer det av og til nye pirater fra havet
    v_chance := case when v_round.is_demo then v_settings.demo_chance else v_settings.chance end;
    -- Til runden har fått min_attacks angrep fra havet, øker sjansen, så de manglende angrepene er sikre når det bare er
    -- like mange muligheter igjen
    v_chance := greatest(v_chance, v_needed::numeric / v_checks_left);
    continue when random() >= v_chance;

    for v_target, v_target_name in
      select rr.region_id, g.name
        from public.round_regions rr join public.regions g on g.id = rr.region_id
        where rr.round_id = v_round.id and g.coastal and not g.locked and rr.pirates_since is null
        order by random()
        limit v_settings.ships
    loop
      insert into public.round_pirate_landings (round_id, region_id, source_region_id, lands_at)
        values (v_round.id, v_target, null, clock_timestamp() + v_settings.countdown);
      insert into public.round_events (round_id, message, effect, region_id)
        values (v_round.id, 'Piratangrep! Et piratskip styrer mot ' || v_target_name || '.', 'pirater_varsel', v_target);
    end loop;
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

-- Bare Edge Functions og pg_cron får kalle funksjonene
revoke execute on function
  public.moc_pirate_settings(),
  public.moc_pirate_defenders(uuid, integer), public.moc_pirates_land_due(), public.moc_pirates_warn(),
  public.moc_pirates_land()
from public, anon, authenticated;

grant execute on function
  public.moc_pirate_settings(),
  public.moc_pirate_defenders(uuid, integer), public.moc_pirates_land_due(), public.moc_pirates_warn(),
  public.moc_pirates_land()
to service_role;

select cron.schedule('moc-pirater', '* * * * *', 'select public.moc_pirates_warn()');
select cron.schedule('moc-pirater-land', '* * * * *', 'select public.moc_pirates_land()');

-- Demorunde: hovedadmin kan starte en runde som spilles av boter i et eget demorom (rooms.demo_of), og følge med på
-- den som observatør. Lærerne har ikke tilgang. Botene er vanlige rader i players (is_bot) uten innlogging. Jobben
-- moc-boter lar dem svare (de later bare som de svarer riktig eller feil), angripe, forsterke og handle i butikken med
-- de samme funksjonene som ekte spillere. Botene i en klan går sammen om ett mål (demo_clan_targets), og forsterker
-- bare svake områder ved fronten, så kartet ikke låser seg. Demoen slettes når hovedadmin sletter den, når en ny
-- startes, og ellers 15 minutter etter at runden er over.

-- Innstillingene til hver bot. Bare for serveren.
create table public.demo_bots (
  player_id uuid primary key references public.players (id) on delete cascade,
  -- 0–1: hvor ofte boten svarer riktig, og hvor vanskelige oppgaver den velger
  skill numeric not null,
  -- Hvor ofte boten handler, i snitt
  interval_seconds numeric not null,
  next_action_at timestamptz not null default now()
);

alter table public.demo_bots enable row level security;
revoke all on public.demo_bots from anon, authenticated;
grant all on public.demo_bots to service_role;

-- Sletter demorommet til rommet, med botene, klanene og runden. Gjør ingenting når rommet ikke har noen demo.
create function public.moc_stop_demo(p_room uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_demo uuid;
begin
  select id into v_demo from public.rooms where demo_of = p_room;
  if v_demo is null then
    return;
  end if;
  -- Rommet kan ikke slettes så lenge det har spillere (on delete restrict)
  delete from public.rounds where room_id = v_demo;
  delete from public.players where room_id = v_demo;
  delete from public.rooms where id = v_demo;
end;
$$;

-- Starter en demorunde for rommet. En demo som allerede finnes, slettes først.
--   p_bots      antall boter, 2–40, fordelt så jevnt som mulig på klanene
--   p_clans     antall klaner, 2–10
--   p_tempo     hvor mange sekunder det i snitt går mellom hver gang en bot handler, 2–60
--   p_skewed    skjev kamp: den første klanen får flinke boter som handler oftere, de andre svake
create function public.moc_start_demo(
  p_room uuid,
  p_bots integer,
  p_clans integer,
  p_minutes integer,
  p_tempo integer,
  p_skewed boolean default false,
  p_topics text[] default null,
  p_pirates boolean default true
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_name text;
  v_demo uuid;
  v_round uuid;
  v_clan_ids uuid[];
  v_clan uuid;
  v_player uuid;
  v_skill numeric;
  v_interval numeric;
  v_names text[] := array[
    'Kvadratklanen', 'De Ukjente', 'Brøkbrigaden', 'Team Pi', 'Parabolene',
    'Rotfolket', 'Fellesnevnerne', 'Faktorflokken', 'Team X', 'Stigningstallene'
  ];
  v_colors text[] := array[
    '#d9483b', '#2f7fd1', '#e2a11b', '#2ea26f', '#8a56c9', '#e0702a', '#19a3a8', '#d44c9c', '#7f8c2d', '#5d6fd6'
  ];
begin
  if p_clans is null or p_clans < 2 or p_clans > cardinality(v_names) then
    raise exception 'Velg 2–% klaner.', cardinality(v_names) using errcode = 'P0001';
  end if;
  if p_bots is null or p_bots < p_clans or p_bots > 40 then
    raise exception 'Velg mellom % og 40 boter.', p_clans using errcode = 'P0001';
  end if;
  if p_minutes is null or p_minutes < 1 or p_minutes > 60 then
    raise exception 'Demorunden må vare 1–60 minutter.' using errcode = 'P0001';
  end if;
  if p_tempo is null or p_tempo < 2 or p_tempo > 60 then
    raise exception 'Ugyldig tempo.' using errcode = 'P0001';
  end if;

  -- Samme lås som moc_start_round, så to demoer ikke startes samtidig for samme rom
  select name into v_name from public.rooms where id = p_room and demo_of is null for update;
  if v_name is null then
    raise exception 'Fant ikke rommet.' using errcode = 'P0001';
  end if;

  perform public.moc_stop_demo(p_room);

  insert into public.rooms (name, demo_of) values (v_name || ' (demo)', p_room) returning id into v_demo;

  for i in 1..p_clans loop
    insert into public.clans (room_id, name, color) values (v_demo, v_names[i], v_colors[i]) returning id into v_clan;
    v_clan_ids := v_clan_ids || v_clan;
  end loop;

  for i in 1..p_bots loop
    -- Bot 1 havner i den første klanen, Bot 2 i den andre osv.
    v_clan := v_clan_ids[(i - 1) % p_clans + 1];
    if p_skewed and v_clan = v_clan_ids[1] then
      v_skill := 0.95;
      v_interval := p_tempo * 0.6;
    elsif p_skewed then
      v_skill := 0.35 + random() * 0.15;
      v_interval := p_tempo;
    else
      v_skill := 0.5 + random() * 0.35;
      v_interval := p_tempo;
    end if;

    insert into public.players (id, username, room_id, clan_id, is_bot)
      values (gen_random_uuid(), 'Bot ' || i, v_demo, v_clan, true)
      returning id into v_player;
    -- Spres ut, så ikke alle botene handler samtidig
    insert into public.demo_bots (player_id, skill, interval_seconds, next_action_at)
      values (v_player, v_skill, v_interval, now() + make_interval(secs => random() * v_interval));
  end loop;

  v_round := public.moc_start_round(v_demo, p_minutes, p_topics, p_pirates);
  update public.rounds set is_demo = true where id = v_round;
  return v_round;
end;
$$;

-- Svarer på en oppgave. Lager oppgave-raden selv (botene trenger ikke selve oppgaven) og later som om den svarer
-- riktig eller feil. Flinke boter velger oftere vanskelige oppgaver.
create function public.moc_bot_answer(p_bot uuid, p_round uuid, p_topics text[], p_skill numeric)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_roll numeric := random();
  v_level integer;
  v_topics text[] := coalesce(nullif(p_topics, '{}'), array['brok', 'algebra', 'potens', 'likning', 'andregrad', 'funksjon']);
  v_task uuid;
begin
  v_level := case when v_roll < 0.5 - 0.3 * p_skill then 1 when v_roll < 0.85 - 0.2 * p_skill then 2 else 3 end;

  -- En spiller har bare én åpen oppgave om gangen
  delete from public.tasks where player_id = p_bot and answered_at is null;
  insert into public.tasks (round_id, player_id, topic, level, answer)
    values (
      p_round, p_bot, v_topics[1 + floor(random() * cardinality(v_topics))::integer], v_level,
      jsonb_build_object('tekst', 'demo')
    )
    returning id into v_task;

  perform public.moc_answer(
    p_bot, v_task, random() < least(0.97, p_skill * case v_level when 1 then 1.1 when 2 then 0.95 else 0.8 end)
  );
end;
$$;

-- Målet klanen går sammen om i en demorunde. Botene i klanen angriper det etter tur til det er tatt. Bare for serveren.
create table public.demo_clan_targets (
  clan_id uuid primary key references public.clans (id) on delete cascade,
  region_id text not null,
  chosen_at timestamptz not null default now()
);

alter table public.demo_clan_targets enable row level security;
revoke all on public.demo_clan_targets from anon, authenticated;
grant all on public.demo_clan_targets to service_role;

-- Om klanen kan angripe området: samme regel som moc_attack. Må grense til klanen, med mindre klanen ikke har noen
-- områder.
create function public.moc_bot_borders(p_round uuid, p_clan uuid, p_region text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
      select 1 from public.round_regions o join public.regions g on g.id = p_region
        where o.round_id = p_round and o.clan_id = p_clan and o.region_id = any (g.neighbors)
    )
    or not exists (select 1 from public.round_regions o where o.round_id = p_round and o.clan_id = p_clan)
$$;

-- Målet til klanen. Det gamle målet gjelder til det er tatt, ikke lenger grenser til klanen, eller har vært målet i
-- 30 sekunder. Et nytt mål velges blant områdene klanen kan angripe, etter hvor mye det koster å ta dem: pirat-områder
-- er mest fristende (de gir gull), deretter områdene til klanen som leder (flest områder), andre klaner og nøytrale
-- områder. Litt tilfeldighet gjør at klanene ikke alltid velger det samme. Null når klanen ikke kan angripe noe.
create function public.moc_bot_target(p_round uuid, p_clan uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_target text;
  v_leader uuid;
begin
  select t.region_id into v_target
    from public.demo_clan_targets t
    join public.round_regions rr on rr.round_id = p_round and rr.region_id = t.region_id
    where t.clan_id = p_clan
      and t.chosen_at > now() - interval '30 seconds'
      and rr.clan_id is distinct from p_clan
      and public.moc_bot_borders(p_round, p_clan, t.region_id);
  if v_target is not null then
    return v_target;
  end if;

  select clan_id into v_leader from public.round_regions
    where round_id = p_round and clan_id is not null and clan_id <> p_clan
    group by clan_id
    order by count(*) desc, random()
    limit 1;

  select rr.region_id into v_target
    from public.round_regions rr join public.regions g on g.id = rr.region_id
    where rr.round_id = p_round
      and rr.clan_id is distinct from p_clan
      and public.moc_bot_borders(p_round, p_clan, rr.region_id)
    order by
      ceil(rr.defenders * g.defense)
        * case
            when rr.pirates_since is not null then 0.4
            when rr.clan_id = v_leader then 0.6
            when rr.clan_id is not null then 0.8
            else 1
          end
        * (0.6 + random() * 0.8)
    limit 1;
  if v_target is null then
    return null;
  end if;

  insert into public.demo_clan_targets (clan_id, region_id, chosen_at)
    values (p_clan, v_target, now())
    on conflict (clan_id) do update set region_id = excluded.region_id, chosen_at = excluded.chosen_at;
  return v_target;
end;
$$;

-- Angriper målet til klanen. Har boten nok soldater, tar den området og lar litt ekstra bli igjen som forsvarere.
-- Ellers angriper den med alle soldatene når det sliter forsvaret godt ned, så neste bot i klanen kan ta det. Gir
-- false når den ikke angrep (den sparer heller opp).
create function public.moc_bot_attack(p_bot uuid, p_round uuid, p_clan uuid, p_soldiers integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_target text;
  v_strength integer;
  v_send integer;
begin
  v_target := public.moc_bot_target(p_round, p_clan);
  if v_target is null then
    return false;
  end if;
  select ceil(rr.defenders * g.defense)::integer into v_strength
    from public.round_regions rr join public.regions g on g.id = rr.region_id
    where rr.round_id = p_round and rr.region_id = v_target;

  if v_strength < p_soldiers then
    v_send := least(p_soldiers, v_strength + 1 + floor((p_soldiers - v_strength - 1) * (0.3 + random() * 0.4))::integer);
  elsif p_soldiers >= 15 and p_soldiers * 3 >= v_strength then
    v_send := p_soldiers;
  else
    return false;
  end if;

  perform public.moc_attack(p_bot, v_target, v_send);
  return true;
end;
$$;

-- Forsterker et svakt område ved fronten mot en annen klan. Gir false når ingen områder trenger det, så soldatene
-- heller brukes til å angripe.
create function public.moc_bot_fortify(p_bot uuid, p_round uuid, p_clan uuid, p_soldiers integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_target text;
begin
  select rr.region_id into v_target
    from public.round_regions rr join public.regions g on g.id = rr.region_id
    where rr.round_id = p_round and rr.clan_id = p_clan and rr.defenders < 10
      and exists (
        select 1 from public.round_regions n
          where n.round_id = p_round and n.region_id = any (g.neighbors) and n.clan_id is not null and n.clan_id <> p_clan
      )
    order by rr.defenders, random()
    limit 1;

  if v_target is null then
    return false;
  end if;

  perform public.moc_fortify(p_bot, v_target, least(p_soldiers, greatest(3, ceil(p_soldiers * (0.2 + random() * 0.2))::integer)));
  return true;
end;
$$;

-- Bruker gullet: nuker en motstander (helst klanen som leder), setter opp missilforsvar eller kjøper soldater
create function public.moc_bot_shop(p_bot uuid, p_round uuid, p_clan uuid, p_gold integer, p_storm boolean)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_roll numeric := random();
  v_target text;
  v_leader uuid;
begin
  if p_gold >= 150 and not p_storm and v_roll < 0.35 then
    select clan_id into v_leader from public.round_regions
      where round_id = p_round and clan_id is not null and clan_id <> p_clan
      group by clan_id
      order by count(*) desc, random()
      limit 1;
    -- Et område med mange forsvarere hos en annen klan
    select region_id into v_target from public.round_regions
      where round_id = p_round and clan_id is not null and clan_id <> p_clan
      order by clan_id = v_leader desc, defenders * random() desc
      limit 1;
    if v_target is not null then
      perform public.moc_nuke(p_bot, v_target);
      return true;
    end if;
  end if;

  if p_gold >= 100 and v_roll < 0.65 then
    -- Det sterkeste egne området som ikke har missilforsvar
    select rr.region_id into v_target from public.round_regions rr
      where rr.round_id = p_round and rr.clan_id = p_clan
        and not exists (
          select 1 from public.round_missile_defenses m where m.round_id = p_round and m.region_id = rr.region_id
        )
      order by rr.defenders desc
      limit 1;
    if v_target is not null then
      perform public.moc_missile_defense(p_bot, v_target);
      return true;
    end if;
  end if;

  if p_gold >= 30 then
    perform public.moc_buy_soldiers(p_bot, least(floor(p_gold / 3.0)::integer, 50));
    return true;
  end if;
  return false;
end;
$$;

-- Én handling for én bot. En del av gangene svarer den på en oppgave uansett, så den tjener soldater og gull jevnt.
-- Ellers angriper den målet til klanen, forsterker en svak front, eller sparer opp ved å svare på en oppgave.
-- Handlinger spillet avviser (P0001, f.eks. at et område ble tatt av noen andre i mellomtiden), hoppes over.
create function public.moc_bot_act(p_bot uuid, p_skill numeric)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_round uuid;
  v_topics text[];
  v_clan uuid;
  v_stats public.player_stats;
  v_storm boolean;
  v_can_answer boolean;
begin
  select r.id, r.topics, p.clan_id into v_round, v_topics, v_clan
    from public.players p join public.rounds r on r.room_id = p.room_id
    where p.id = p_bot and r.ends_at > now();
  if v_round is null or v_clan is null then
    return;
  end if;
  select * into v_stats from public.player_stats where round_id = v_round and player_id = p_bot;
  if v_stats.player_id is null then
    return;
  end if;
  v_storm := public.moc_in_storm(v_round, v_clan);
  -- Etter et feil svar må spillerne vente litt (cooldown_until), som i Edge Function spill
  v_can_answer := v_stats.cooldown_until is null or v_stats.cooldown_until <= now();

  begin
    if v_stats.gold >= 100 and random() < 0.25 and public.moc_bot_shop(p_bot, v_round, v_clan, v_stats.gold, v_storm) then
      return;
    end if;
    if v_can_answer and random() < 0.35 then
      perform public.moc_bot_answer(p_bot, v_round, v_topics, p_skill);
      return;
    end if;
    if v_stats.soldiers >= 5 and not v_storm and public.moc_bot_attack(p_bot, v_round, v_clan, v_stats.soldiers) then
      return;
    end if;
    if v_stats.soldiers >= 10 and random() < 0.3 and public.moc_bot_fortify(p_bot, v_round, v_clan, v_stats.soldiers) then
      return;
    end if;
    -- Sparer opp til neste angrep
    if v_can_answer then
      perform public.moc_bot_answer(p_bot, v_round, v_topics, p_skill);
    elsif v_stats.gold >= 30 and random() < 0.3 then
      perform public.moc_buy_soldiers(p_bot, least(floor(v_stats.gold / 3.0)::integer, 30));
    end if;
  exception
    when sqlstate 'P0001' then
      null;
  end;
end;
$$;

-- Jobben moc-boter, hvert 5. sekund: botene som skal handle, gjør det. Er tempoet raskere enn jobben, handler hver bot
-- flere ganger (høyst tre). Rydder også bort demoer som har vært over i 15 minutter.
create function public.moc_bot_tick()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_bot record;
  v_actions integer;
begin
  for v_bot in
    select b.player_id, b.skill, b.interval_seconds, b.next_action_at
      from public.demo_bots b
      join public.players p on p.id = b.player_id
      join public.rounds r on r.room_id = p.room_id
      where r.is_demo and r.ends_at > now() and b.next_action_at <= now()
      order by random()
  loop
    v_actions := least(3, 1 + floor(extract(epoch from now() - v_bot.next_action_at) / v_bot.interval_seconds)::integer);
    for i in 1..v_actions loop
      begin
        perform public.moc_bot_act(v_bot.player_id, v_bot.skill);
      exception
        when others then
          -- En feil hos én bot skal ikke stoppe de andre
          raise warning 'moc_bot_tick: % (bot %)', sqlerrm, v_bot.player_id;
      end;
    end loop;
    update public.demo_bots
      set next_action_at = now() + make_interval(secs => v_bot.interval_seconds * (0.5 + random()))
      where player_id = v_bot.player_id;
  end loop;

  perform public.moc_stop_demo(d.demo_of)
    from public.rooms d
    where d.demo_of is not null
      and not exists (
        select 1 from public.rounds r where r.room_id = d.id and r.ends_at > now() - interval '15 minutes'
      );
end;
$$;

-- Bare Edge Functions og pg_cron får kalle funksjonene
revoke execute on function
  public.moc_stop_demo(uuid), public.moc_start_demo(uuid, integer, integer, integer, integer, boolean, text[], boolean),
  public.moc_bot_answer(uuid, uuid, text[], numeric), public.moc_bot_attack(uuid, uuid, uuid, integer),
  public.moc_bot_fortify(uuid, uuid, uuid, integer), public.moc_bot_shop(uuid, uuid, uuid, integer, boolean),
  public.moc_bot_borders(uuid, uuid, text), public.moc_bot_target(uuid, uuid), public.moc_bot_act(uuid, numeric),
  public.moc_bot_tick()
from public, anon, authenticated;

grant execute on function
  public.moc_stop_demo(uuid), public.moc_start_demo(uuid, integer, integer, integer, integer, boolean, text[], boolean),
  public.moc_bot_answer(uuid, uuid, text[], numeric), public.moc_bot_attack(uuid, uuid, uuid, integer),
  public.moc_bot_fortify(uuid, uuid, uuid, integer), public.moc_bot_shop(uuid, uuid, uuid, integer, boolean),
  public.moc_bot_borders(uuid, uuid, text), public.moc_bot_target(uuid, uuid), public.moc_bot_act(uuid, numeric),
  public.moc_bot_tick()
to service_role;

select cron.schedule('moc-boter', '5 seconds', 'select public.moc_bot_tick()');
