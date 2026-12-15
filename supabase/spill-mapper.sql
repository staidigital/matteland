-- Mapper: læreren kan dele spillerne i rommet sitt inn i mapper, f.eks. én per klasse, og velge en hel mappe til
-- neste runde. Mappene hører til ett rom. En spiller ligger i høyst én mappe, og bare i en mappe i sitt eget rom.
--
-- Kjøres i SQL Editor på en database som allerede har spill-rom.sql, rett før den nye Edge Function
-- (administrer-spillere) og frontenden publiseres. Kan kjøres midt i en runde. Den gamle Edge Function og den gamle
-- adminsiden virker fortsatt etterpå, men den nye adminsiden virker ikke før SQL-en er kjørt.
--
-- Krever Postgres 15 eller nyere (on delete set null med kolonneliste). Eksisterende spillere får ingen mappe, og
-- vises under «Uten mappe». Ingenting annet endres.

begin;

create table public.folders (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  name text not null check (name = btrim(name) and length(name) between 1 and 40),
  created_at timestamptz not null default now(),
  -- Målet for den sammensatte fremmednøkkelen fra players
  unique (room_id, id)
);

-- To mapper i samme rom kan ikke hete det samme, uansett store og små bokstaver
create unique index folders_room_name on public.folders (room_id, lower(name));

alter table public.players add column folder_id uuid;

-- Sammensatt nøkkel, så en spiller bare kan ligge i en mappe i sitt eget rom.
-- Slettes mappen, blir bare folder_id null (spilleren havner i «Uten mappe»), mens room_id står urørt.
alter table public.players
  add constraint players_folder_fkey foreign key (room_id, folder_id)
  references public.folders (room_id, id) on delete set null (folder_id);

create index on public.players (room_id, folder_id);

alter table public.folders enable row level security;

revoke all on public.folders from anon, authenticated;
grant select on public.folders to authenticated;
grant all on public.folders to service_role;

-- Spillerne trenger ikke å se mappene. All skriving går via Edge Function administrer-spillere.
create policy "Læreren ser mappene i rommet sitt, hovedadmin ser alle" on public.folders for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.rooms r where r.id = room_id and r.owner_id = auth.uid())
  );

commit;
