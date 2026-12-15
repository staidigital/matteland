-- Styrketall per spiller, så «Fordel på klaner» kan lage jevne klaner. Statistikken tas vare på når en runde slettes
-- (moc_start_round sletter forrige runde i rommet), så den overlever fra runde til runde.
--
-- Kjøres i SQL Editor på en database som allerede har spill-poeng.sql, rett før den nye Edge Function
-- (administrer-spillere) og frontenden publiseres. Kan kjøres midt i en runde. Den gamle Edge Function virker
-- fortsatt etterpå, men fordeler tilfeldig til den nye er publisert.

begin;

-- Poeng for riktige svar, vektet etter nivået på oppgaven: 1, 2 eller 3 per riktige svar
alter table public.player_stats add column points integer not null default 0;

-- Nivået ble ikke lagret sammen med svaret før, så rundene som finnes, får et anslag:
-- antall riktige ganger snittnivået på oppgavene spilleren svarte på i runden
update public.player_stats s
  set points = round(s.correct * coalesce(
    (select avg(t.level) from public.tasks t
      where t.round_id = s.round_id and t.player_id = s.player_id and t.answered_at is not null),
    1))
  where s.correct > 0;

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
-- fortsatt her. Spillere som ikke svarte på noe, var trolig ikke til stede, og telles ikke.
create function public.moc_archive_round()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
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

-- Som før, men riktige svar gir også poeng etter nivået på oppgaven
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
      v_soldiers := ceil(v_soldiers * 1.5);
      v_gold := ceil(v_gold * 1.5);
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
    'status', to_jsonb(v_stats)
  );
end;
$$;

commit;
