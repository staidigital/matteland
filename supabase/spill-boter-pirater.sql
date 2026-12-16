-- Livligere demorunde og flere pirater (#45)
--
--   Pirater   Et angrep fra havet rammer to tilfeldige kystområder samtidig (moc_pirate_settings.ships), med et varsel
--             for hvert område. Stilleperiodene i starten og slutten av runden er høyst en femtedel av runden hver, så
--             også korte runder får pirater. Hver runde med pirater får minst ett angrep fra havet: til det har
--             kommet, øker sjansen, så angrepet er sikkert ved siste mulighet. Demorunder har høyere sjanse for nye
--             angrep, så det skjer mer mens hovedadmin tester.
--   Boter     Botene i en klan går sammen om ett mål (demo_clan_targets): helst pirat-områder, ellers billige områder
--             og områdene til klanen som leder. Har boten nok soldater, tar den området. Ellers angriper den likevel
--             når den kan slite ned forsvaret, så neste bot kan ta det, eller sparer opp ved å svare på oppgaver. Den
--             forsterker bare svake områder ved fronten, så soldatene ikke blir stående som forsvarere og låser kartet.
--
-- Kjøres i SQL Editor på en database som allerede har spill-demo-admin.sql, rett før frontenden publiseres. Kan kjøres
-- midt i en runde.

begin;

-- Tallene for piratene. Nye kolonner, så funksjonen må lages på nytt. moc_attack leser bare reward.
drop function public.moc_pirate_settings();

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
  select interval '3 minutes', interval '2 minutes', 0.2, 0.2, 0.4, 2, interval '3 minutes', interval '5 seconds', 10
$$;

-- Jobben moc-pirater, hvert minutt: varsler nye piratangrep. Høyst ett angrep per runde hvert minutt, og spredning går
-- foran nye angrep fra havet. Et angrep fra havet rammer flere kystområder samtidig, med et varsel for hvert.
create or replace function public.moc_pirates_warn()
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

    -- Piratene som har holdt et område lengst, rykker fram til et tilfeldig naboområde de ikke holder
    v_source := null;
    v_target := null;
    select rr.region_id, n.region_id into v_source, v_target
      from public.round_regions rr
      join public.regions g on g.id = rr.region_id
      join public.round_regions n on n.round_id = rr.round_id and n.region_id = any (g.neighbors)
      where rr.round_id = v_round.id
        and rr.pirates_since <= now() - v_settings.spread_after
        and n.pirates_since is null
      order by rr.pirates_since, random()
      limit 1;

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
    -- Til det første angrepet fra havet har kommet, øker sjansen, så det er sikkert ved siste mulighet. Jobben går
    -- hvert minutt, så det er så mange muligheter igjen som det er hele minutter igjen av vinduet, pluss denne.
    if not exists (
      select 1 from public.round_events e
        where e.round_id = v_round.id and e.effect = 'pirater_varsel' and e.source_region_id is null
    ) then
      v_checks_left := floor(extract(epoch from v_round.ends_at - v_quiet_end - now()) / 60)::integer + 1;
      v_chance := greatest(v_chance, 1.0 / greatest(v_checks_left, 1));
    end if;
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
create or replace function public.moc_bot_attack(p_bot uuid, p_round uuid, p_clan uuid, p_soldiers integer)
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
create or replace function public.moc_bot_fortify(p_bot uuid, p_round uuid, p_clan uuid, p_soldiers integer)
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
create or replace function public.moc_bot_shop(p_bot uuid, p_round uuid, p_clan uuid, p_gold integer, p_storm boolean)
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
create or replace function public.moc_bot_act(p_bot uuid, p_skill numeric)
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

-- Bare Edge Functions og pg_cron får kalle funksjonene
revoke execute on function
  public.moc_pirate_settings(), public.moc_bot_borders(uuid, uuid, text), public.moc_bot_target(uuid, uuid)
from public, anon, authenticated;

grant execute on function
  public.moc_pirate_settings(), public.moc_bot_borders(uuid, uuid, text), public.moc_bot_target(uuid, uuid)
to service_role;

commit;
