-- Demorunder er bare for hovedadmin, ikke for lærerne. Tar bort lærertilgangen spill-demo.sql la inn: lærerne får
-- ikke lenger lese demorommet til sitt rom (moc_my_demo_room). Hovedadmin ser alle rom (is_admin), også demorommene.
-- Edge Function administrer-spillere avviser demohandlingene fra lærere.
--
-- Kjøres i SQL Editor på en database som allerede har spill-demo.sql. Kan kjøres midt i en runde.

begin;

drop policy "Eget rom, hovedadmin ser alle" on public.rooms;
create policy "Eget rom, hovedadmin ser alle"
  on public.rooms for select to authenticated
  using (public.is_admin() or id = (select public.moc_my_room()));

drop policy "Eget rom, hovedadmin ser alle" on public.players;
create policy "Eget rom, hovedadmin ser alle"
  on public.players for select to authenticated
  using (public.is_admin() or room_id = (select public.moc_my_room()));

drop policy "Eget rom, hovedadmin ser alle" on public.clans;
create policy "Eget rom, hovedadmin ser alle" on public.clans for select to authenticated
  using (public.is_admin() or room_id = (select public.moc_my_room()));

drop policy "Eget rom, hovedadmin ser alle" on public.rounds;
create policy "Eget rom, hovedadmin ser alle" on public.rounds for select to authenticated
  using (public.is_admin() or room_id = (select public.moc_my_room()));

drop function public.moc_my_demo_room();

commit;
