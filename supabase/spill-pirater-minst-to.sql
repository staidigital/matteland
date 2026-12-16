-- Minst to piratangrep fra havet i hver runde med pirater (#45). Før var bare det første angrepet sikret.
--
-- Til runden har fått min_attacks angrep fra havet (moc_pirate_settings), øker sjansen, så de manglende angrepene er
-- sikre når det bare er like mange muligheter igjen. Da går nye angrep også foran pirater som sprer seg over land.
-- Jobben moc-pirater går bare hvert minutt, så runder på 3 minutter eller kortere rekker ikke alltid to angrep.
--
-- Kjøres i SQL Editor på en database som allerede har spill-boter-pirater.sql. Kan kjøres midt i en runde.

begin;

-- Tallene for piratene. Ny kolonne (min_attacks), så funksjonen må lages på nytt. moc_attack leser bare reward.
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

-- Jobben moc-pirater, hvert minutt: varsler nye piratangrep. Høyst ett angrep per runde hvert minutt, og spredning går
-- foran nye angrep fra havet, med mindre runden ellers ikke rekker å få min_attacks angrep fra havet. Et angrep fra
-- havet rammer flere kystområder samtidig, med et varsel for hvert.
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

-- Bare Edge Functions og pg_cron får kalle funksjonene
revoke execute on function public.moc_pirate_settings() from public, anon, authenticated;
grant execute on function public.moc_pirate_settings() to service_role;

commit;
