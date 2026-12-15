-- Kontrollpoeng og skatt, så det lønner seg å kjempe om områdene hele runden og ikke spare soldatene til slutten.
-- Kjøres i SQL Editor på en database som allerede har spill-temaer.sql. Edge Functions er uendret.
-- Kan kjøres midt i en runde: områdene klanene eier, teller fra nå av. Publiser frontenden etterpå, for den
-- leser owned_since og round_scores, som ikke finnes før dette er kjørt.

begin;

alter table public.round_regions add column owned_since timestamptz not null default now();

-- Runder som allerede er over, regnes som om klanene eide områdene fra start, så sluttstillingen ikke blir 0 poeng.
-- Runder som pågår, teller fra nå.
update public.round_regions rr set owned_since = r.started_at
  from public.rounds r
  where r.id = rr.round_id and r.ends_at <= now();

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

commit;
