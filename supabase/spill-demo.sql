-- Demorunde: læreren kan starte en runde som spilles av boter, og følge med på den som observatør. Gjør det lett å
-- teste ting som bare viser seg når en runde er i gang (sabotasje, skatt, nuker, pirater, klanstørrelse osv.).
--
--   Demorom   Hver lærer kan ha ett demorom (rooms.demo_of peker på lærerens vanlige rom). Det har ingen eier, så alt
--             som slår opp rommet til læreren (moc_my_room, tilgangen til historikk, passord og mapper), finner
--             fortsatt bare det vanlige rommet. Demoen blander seg aldri med ekte elever, og kan kjøres mens klassen
--             spiller en vanlig runde. Læreren og hovedadmin får lese demorommet (moc_my_demo_room).
--   Boter     Vanlige rader i players med is_bot = true og uten innlogging. players.id peker ikke lenger rett på
--             auth.users: fremmednøkkelen ligger på login_id, som er id for ekte spillere og null for boter.
--   Handling  Jobben moc-boter (hvert 5. sekund) lar botene i pågående demorunder gjøre noe: svare på en oppgave
--             (later bare som de svarer riktig eller feil), angripe, forsterke, kjøpe soldater, nuke eller sette opp
--             missilforsvar. De bruker de samme funksjonene som ekte spillere, så skatt, poeng og hendelser går som
--             vanlig.
--   Historikk Demorunder (rounds.is_demo) arkiveres ikke i player_history, og demorommet har egne klaner og poeng.
--   Rydding   Demorommet, botene og klanene slettes når læreren sletter demoen, når en ny demo startes, og ellers
--             av seg selv 15 minutter etter at demorunden er over (så læreren rekker å se resultatet).
--
-- Kjøres i SQL Editor på en database som allerede har spill-pirater.sql, rett før den nye Edge Function
-- (administrer-spillere) og frontenden publiseres. Kan kjøres midt i en runde. Krever pg_cron 1.5 eller nyere
-- (jobber som kjører hvert 5. sekund).

begin;

-- Demorommet til et vanlig rom. Et rom har enten en eier (vanlig rom) eller demo_of (demorom).
alter table public.rooms alter column owner_id drop not null;
alter table public.rooms
  add column demo_of uuid unique references public.rooms (id) on delete cascade,
  add constraint rooms_eier_eller_demo check ((owner_id is null) <> (demo_of is null));

-- Boter har ingen innlogging. Ekte spillere må fortsatt ha en, og slettes sammen med den.
alter table public.players add column is_bot boolean not null default false;
alter table public.players drop constraint players_id_fkey;
alter table public.players
  add column login_id uuid generated always as (case when is_bot then null else id end) stored
    references auth.users (id) on delete cascade;

-- Brukernavnene til ekte spillere er unike (de er innloggingen). Botene heter «Bot 1», «Bot 2» osv. i hvert demorom,
-- og kan ikke forveksles med ekte spillere, som bare kan ha små bokstaver, tall, - og _.
alter table public.players drop constraint players_username_key;
create unique index players_username_key on public.players (username) where not is_bot;
create unique index players_bot_username on public.players (room_id, username) where is_bot;

alter table public.rounds add column is_demo boolean not null default false;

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

-- Demorommet til læreren som er logget inn, eller null. Spillere eier ikke noe rom, og får derfor alltid null.
-- Security definer, så funksjonen kan brukes i RLS-reglene til rooms.
create function public.moc_my_demo_room()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.id from public.rooms d join public.rooms r on r.id = d.demo_of where r.owner_id = auth.uid()
$$;

revoke execute on function public.moc_my_demo_room() from public, anon;
grant execute on function public.moc_my_demo_room() to authenticated, service_role;

-- Læreren får lese demorommet sitt. Tabellene for runden (round_regions osv.) følger tilgangen til rounds.
drop policy "Eget rom, hovedadmin ser alle" on public.rooms;
create policy "Eget rom, hovedadmin ser alle"
  on public.rooms for select to authenticated
  using (public.is_admin() or id = (select public.moc_my_room()) or id = (select public.moc_my_demo_room()));

drop policy "Eget rom, hovedadmin ser alle" on public.players;
create policy "Eget rom, hovedadmin ser alle"
  on public.players for select to authenticated
  using (public.is_admin() or room_id = (select public.moc_my_room()) or room_id = (select public.moc_my_demo_room()));

drop policy "Eget rom, hovedadmin ser alle" on public.clans;
create policy "Eget rom, hovedadmin ser alle" on public.clans for select to authenticated
  using (public.is_admin() or room_id = (select public.moc_my_room()) or room_id = (select public.moc_my_demo_room()));

drop policy "Eget rom, hovedadmin ser alle" on public.rounds;
create policy "Eget rom, hovedadmin ser alle" on public.rounds for select to authenticated
  using (public.is_admin() or room_id = (select public.moc_my_room()) or room_id = (select public.moc_my_demo_room()));

-- Som før, men demorunder arkiveres ikke: botene skal ikke telle i historikken eller styrketallene
create or replace function public.moc_archive_round()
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

-- Angriper et naboområde. Foretrekker områder boten kan ta, og av dem de billigste. Kan den ikke ta noe, prøver den
-- av og til likevel med halvparten av soldatene, så forsvaret slites ned. Gir false når den ikke angrep.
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
  select rr.region_id, ceil(rr.defenders * g.defense)::integer into v_target, v_strength
    from public.round_regions rr join public.regions g on g.id = rr.region_id
    where rr.round_id = p_round
      and rr.clan_id is distinct from p_clan
      -- Samme regel som moc_attack: må grense til klanen, med mindre klanen ikke har noen områder
      and (
        exists (select 1 from public.round_regions o where o.round_id = p_round and o.clan_id = p_clan and o.region_id = any (g.neighbors))
        or not exists (select 1 from public.round_regions o where o.round_id = p_round and o.clan_id = p_clan)
      )
    order by ceil(rr.defenders * g.defense) >= p_soldiers, ceil(rr.defenders * g.defense) * (0.5 + random())
    limit 1;

  if v_target is null then
    return false;
  end if;

  if v_strength < p_soldiers then
    -- Nok til å ta området, og litt ekstra som blir igjen som forsvarere
    v_send := least(p_soldiers, v_strength + 1 + floor((p_soldiers - v_strength - 1) * random() * 0.6)::integer);
  elsif random() < 0.3 then
    v_send := ceil(p_soldiers * 0.5)::integer;
  else
    return false;
  end if;

  perform public.moc_attack(p_bot, v_target, v_send);
  return true;
end;
$$;

-- Flytter en del av soldatene inn i et eget område, helst ved fronten og der det er få forsvarere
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
    where rr.round_id = p_round and rr.clan_id = p_clan
    order by
      exists (
        select 1 from public.round_regions n
          where n.round_id = p_round and n.region_id = any (g.neighbors) and n.clan_id is distinct from p_clan
      ) desc,
      rr.defenders + random() * 10
    limit 1;

  if v_target is null then
    return false;
  end if;

  perform public.moc_fortify(p_bot, v_target, greatest(1, ceil(p_soldiers * (0.3 + random() * 0.4))::integer));
  return true;
end;
$$;

-- Bruker gullet: nuker en motstander, setter opp missilforsvar eller kjøper soldater
create function public.moc_bot_shop(p_bot uuid, p_round uuid, p_clan uuid, p_gold integer, p_storm boolean)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_roll numeric := random();
  v_target text;
begin
  if p_gold >= 150 and not p_storm and v_roll < 0.35 then
    -- Et område med mange forsvarere hos en annen klan
    select region_id into v_target from public.round_regions
      where round_id = p_round and clan_id is not null and clan_id <> p_clan
      order by defenders * random() desc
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

-- Én handling for én bot, vektet så det ligner vanlig spill: omtrent halvparten av gangene svarer den på en oppgave,
-- ellers bruker den soldatene og gullet. Handlinger spillet avviser (P0001, f.eks. at et område ble tatt av noen
-- andre i mellomtiden), hoppes over.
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
    if v_can_answer and random() < 0.5 then
      perform public.moc_bot_answer(p_bot, v_round, v_topics, p_skill);
      return;
    end if;
    if v_stats.gold >= 100 and random() < 0.3 and public.moc_bot_shop(p_bot, v_round, v_clan, v_stats.gold, v_storm) then
      return;
    end if;
    if v_stats.soldiers >= 10 and not v_storm and random() < 0.7
       and public.moc_bot_attack(p_bot, v_round, v_clan, v_stats.soldiers) then
      return;
    end if;
    if v_stats.soldiers >= 10 and public.moc_bot_fortify(p_bot, v_round, v_clan, v_stats.soldiers) then
      return;
    end if;
    if v_can_answer then
      perform public.moc_bot_answer(p_bot, v_round, v_topics, p_skill);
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
  public.moc_bot_act(uuid, numeric), public.moc_bot_tick()
from public, anon, authenticated;

grant execute on function
  public.moc_stop_demo(uuid), public.moc_start_demo(uuid, integer, integer, integer, integer, boolean, text[], boolean),
  public.moc_bot_answer(uuid, uuid, text[], numeric), public.moc_bot_attack(uuid, uuid, uuid, integer),
  public.moc_bot_fortify(uuid, uuid, uuid, integer), public.moc_bot_shop(uuid, uuid, uuid, integer, boolean),
  public.moc_bot_act(uuid, numeric), public.moc_bot_tick()
to service_role;

select cron.schedule('moc-boter', '5 seconds', 'select public.moc_bot_tick()');

commit;
