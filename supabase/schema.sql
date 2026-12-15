-- Databaseoppsettet til Math of Clans. Kjøres manuelt i Supabase sin SQL Editor.
--
-- Roller ligger i app_metadata.role på brukeren:
--   'admin'  – hovedadmin. Ser alle rom og oppretter lærere.
--   'laerer' – admin for sitt eget rom. Opprettes av hovedadmin på admin-siden.
-- Hovedadmin lages for hånd i Supabase, og trenger et eget rom:
--   insert into public.rooms (name, owner_id) values ('<brukernavn>', '<bruker-id>');

-- Hver lærer har ett rom. Spillere, klaner og runder hører til et rom, så flere rom kan spille samtidig.
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  -- Null for demorom (spill.sql, demorunde)
  owner_id uuid unique references auth.users (id) on delete cascade,
  -- Settes av «Vis lagene». rooms er i sanntidspublikasjonen, så spillerne henter de nye lagene når den endres.
  teams_shown_at timestamptz,
  -- Demorommet til et vanlig rom, der boter spiller en demorunde. Har ingen eier, så alt som slår opp rommet til
  -- læreren, finner bare det vanlige rommet.
  demo_of uuid unique references public.rooms (id) on delete cascade,
  constraint rooms_eier_eller_demo check ((owner_id is null) <> (demo_of is null))
);

-- Rommet kan ikke slettes så lenge det har spillere, ellers ville innloggingene deres blitt liggende igjen
-- Boter (is_bot) i demorunder har ingen innlogging. Fremmednøkkelen ligger derfor på login_id, som er id for ekte
-- spillere og null for boter, så ekte spillere fortsatt må ha en innlogging og slettes sammen med den.
create table public.players (
  id uuid primary key,
  username text not null,
  room_id uuid not null references public.rooms (id) on delete restrict,
  created_at timestamptz not null default now(),
  is_bot boolean not null default false,
  login_id uuid generated always as (case when is_bot then null else id end) stored
    references auth.users (id) on delete cascade
);
create index on public.players (room_id);
-- Brukernavnene til ekte spillere er unike (de er innloggingen). Botene heter «Bot 1», «Bot 2» osv. i hvert demorom.
create unique index players_username_key on public.players (username) where not is_bot;
create unique index players_bot_username on public.players (room_id, username) where is_bot;

-- Passord i klartekst, så læreren kan dele dem ut. Lærernes passord ligger også her, men vises bare for hovedadmin.
create table public.player_credentials (
  user_id uuid primary key references auth.users (id) on delete cascade,
  password_plain text not null
);

alter table public.rooms enable row level security;
alter table public.players enable row level security;
alter table public.player_credentials enable row level security;

-- Sjekker rollen som hovedadmin i innloggingstokenet
create function public.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
$$;

-- Rommet til den innloggede: rommet spilleren er i, eller rommet læreren eier.
-- Security definer, så funksjonen kan brukes i RLS-reglene til tabellene den selv leser.
create function public.moc_my_room()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select room_id from public.players where id = auth.uid()),
    (select id from public.rooms where owner_id = auth.uid())
  )
$$;

-- Demorommet til læreren som er logget inn, eller null. Spillere eier ikke noe rom, og får derfor alltid null.
create function public.moc_my_demo_room()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.id from public.rooms d join public.rooms r on r.id = d.demo_of where r.owner_id = auth.uid()
$$;

revoke execute on function public.moc_my_room(), public.moc_my_demo_room() from public, anon;
grant execute on function public.moc_my_room(), public.moc_my_demo_room() to authenticated, service_role;

-- Læreren ser også demorommet sitt
create policy "Eget rom, hovedadmin ser alle"
  on public.rooms for select to authenticated
  using (public.is_admin() or id = (select public.moc_my_room()) or id = (select public.moc_my_demo_room()));

-- Klanene skal kunne se hvem som er med på hvilket lag. Passordene ligger i en egen tabell.
create policy "Eget rom, hovedadmin ser alle"
  on public.players for select to authenticated
  using (public.is_admin() or room_id = (select public.moc_my_room()) or room_id = (select public.moc_my_demo_room()));

create policy "Læreren ser passordene i rommet sitt, hovedadmin ser alle"
  on public.player_credentials for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.players p
      join public.rooms r on r.id = p.room_id
      where p.id = user_id and r.owner_id = auth.uid()
    )
  );

-- Klienten får bare lese. All skriving går via Edge Function.
revoke all on public.rooms, public.players, public.player_credentials from anon, authenticated;
grant select on public.rooms, public.players, public.player_credentials to authenticated;
grant all on public.rooms, public.players, public.player_credentials to service_role;

-- Mapper i rommet, f.eks. én per klasse. En spiller ligger i høyst én mappe, og bare i en mappe i sitt eget rom.
-- Slettes mappen, blir bare folder_id null (spilleren havner i «Uten mappe»). Krever Postgres 15 eller nyere.
create table public.folders (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  name text not null check (name = btrim(name) and length(name) between 1 and 40),
  created_at timestamptz not null default now(),
  unique (room_id, id)
);
create unique index folders_room_name on public.folders (room_id, lower(name));

alter table public.players add column folder_id uuid;
alter table public.players
  add constraint players_folder_fkey foreign key (room_id, folder_id)
  references public.folders (room_id, id) on delete set null (folder_id);
create index on public.players (room_id, folder_id);

alter table public.folders enable row level security;

-- Spillerne trenger ikke å se mappene
create policy "Læreren ser mappene i rommet sitt, hovedadmin ser alle" on public.folders for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.rooms r where r.id = room_id and r.owner_id = auth.uid())
  );

revoke all on public.folders from anon, authenticated;
grant select on public.folders to authenticated;
grant all on public.folders to service_role;

alter publication supabase_realtime add table public.rooms;
