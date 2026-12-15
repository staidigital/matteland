-- Kompensasjon for klaner med færre spillere. En klan på 3 løser færre oppgaver samtidig enn en klan på 4, så den får
-- litt flere soldater og litt mer gull per riktige svar: belønningen ganges med største klan / denne klanen, f.eks.
-- 4/3 for en klan på 3 når de største har 4. De største klanene får faktor 1. Skatten endres ikke, den deles allerede
-- på medlemmene.
--
-- Antall spillere per klan telles når runden starter, og ligger fast gjennom runden, selv om spillere slettes eller
-- slutter å svare.
--
-- Kjøres i SQL Editor på en database som allerede har spill-styrke.sql, rett før den nye Edge Function
-- (administrer-spillere) og frontenden publiseres. Kan kjøres midt i en runde: runder som allerede er i gang, har ingen
-- klanstørrelser lagret og fortsetter uten kompensasjon. Den gjelder fra neste runde.

begin;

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

-- Som før, men teller spillerne i hver klan når runden starter
create or replace function public.moc_start_round(p_room uuid, p_minutes integer, p_topics text[] default null)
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

  insert into public.round_clans (round_id, clan_id, players)
    select v_round, clan_id, count(*) from public.players
      where room_id = p_room and clan_id is not null
      group by clan_id;

  insert into public.round_events (round_id, message) values (v_round, 'Runden har startet!');
  return v_round;
end;
$$;

-- Som før, men riktige svar ganges også med størrelsesfaktoren til klanen. Poengene (styrken til spilleren) endres ikke.
create or replace function public.moc_answer(p_player uuid, p_task uuid, p_correct boolean)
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

    -- Klaner med færre spillere enn de største får største klan / denne klanen. Runder som startet før
    -- spill-klanstorrelse.sql ble kjørt, har ingen rader her og får ingen kompensasjon.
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

commit;
