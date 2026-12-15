-- «Vis lagene»: læreren nullstiller forrige runde i rommet, så spillerne ser de nye lagene før runden starter.
--
-- Kjøres i SQL Editor på en database som allerede har spill-rom.sql, rett før den nye Edge Function
-- (administrer-spillere) og frontenden publiseres. Kan kjøres midt i en runde. Den gamle Edge Function og
-- frontenden virker fortsatt etterpå.
--
-- rooms legges i sanntidspublikasjonen. Når læreren trykker «Vis lagene», endres teams_shown_at, og alle
-- spillerne i rommet henter klanene på nytt. Det virker også når det ikke finnes noen runde å slette, f.eks. når
-- læreren har justert klanene for hånd og trykker en gang til.

begin;

alter table public.rooms add column teams_shown_at timestamptz;

-- Sletter rommets runder, slik moc_start_round gjør før den lager en ny. Kartet, poengene, hendelsene og
-- spillerstatistikken forsvinner med dem (on delete cascade). Spillerhistorikken til balansert klanfordeling tas
-- vare på som før. Andre rom berøres ikke.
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

revoke execute on function public.moc_show_teams(uuid) from public, anon, authenticated;
grant execute on function public.moc_show_teams(uuid) to service_role;

-- RLS gjelder også sanntid, så spillerne får bare endringer i sitt eget rom
alter publication supabase_realtime add table public.rooms;

commit;
