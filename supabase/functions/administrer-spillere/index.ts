// Oppretter, endrer og sletter spillere og mapper, fordeler klaner, styrer runder og griper inn i dem (sabotasje), og
// starter demorunder med boter. Trenger secret-nøkkelen, så det kan ikke gjøres fra nettleseren.
// Alt gjelder ett rom: en lærer styrer bare sitt eget, mens hovedadmin kan velge rom og dessuten opprette og slette lærere.
// Publiseres med --no-verify-jwt, fordi innloggingen sjekkes her i koden.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { TEMAER } from '../spill/oppgaver.ts'
import { fordelBalansert, fordelTilfeldig } from './klaner.ts'

const EPOST_DOMENE = 'spillere.matteland.no'
const GYLDIG_BRUKERNAVN = /^[a-z0-9_-]{2,30}$/

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function svar(status: number, innhold: Record<string, unknown>) {
  return new Response(JSON.stringify(innhold), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

const hemmeligeNokler = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}')
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Object.values(hemmeligeNokler)[0] as string, {
  auth: { persistSession: false, autoRefreshToken: false },
})

/** Lager en innlogging og lagrer passordet i oversikten. Gir enten id-en eller et ferdig feilsvar. */
async function lagBruker(brukernavn: unknown, passord: unknown, rolle?: 'laerer'): Promise<{ id: string } | { feil: Response }> {
  if (typeof brukernavn !== 'string' || typeof passord !== 'string') {
    return { feil: svar(400, { feil: 'Brukernavn og passord må fylles ut.' }) }
  }
  const navn = brukernavn.trim().toLowerCase()
  if (!GYLDIG_BRUKERNAVN.test(navn)) {
    return { feil: svar(400, { feil: 'Brukernavnet må ha 2–30 tegn: a–z, 0–9, - eller _.' }) }
  }

  const { data, error } = await admin.auth.admin.createUser({
    email: `${navn}@${EPOST_DOMENE}`,
    password: passord,
    email_confirm: true,
    ...(rolle ? { app_metadata: { role: rolle } } : {}),
  })
  if (error) {
    if (error.code === 'email_exists') return { feil: svar(409, { feil: 'Brukernavnet er allerede tatt.' }) }
    return { feil: svar(400, { feil: error.message }) }
  }

  const id = data.user.id
  const { error: passordFeil } = await admin.from('player_credentials').insert({ user_id: id, password_plain: passord })
  if (passordFeil) {
    await admin.auth.admin.deleteUser(id)
    return { feil: svar(500, { feil: passordFeil.message }) }
  }
  return { id }
}

/** Nye spillere kan legges rett i en mappe. Mappen sjekkes før brukeren lages, så det ikke blir noe å rydde opp. */
async function opprett(rom: string, brukernavn: unknown, passord: unknown, mappe: unknown) {
  if (mappe && !(await erMappe(mappe, rom))) return svar(404, { feil: 'Fant ikke mappen.' })
  const bruker = await lagBruker(brukernavn, passord)
  if ('feil' in bruker) return bruker.feil

  const navn = (brukernavn as string).trim().toLowerCase()
  const { error } = await admin
    .from('players')
    .insert({ id: bruker.id, username: navn, room_id: rom, folder_id: mappe || null })
  if (error) {
    // Passordraden slettes sammen med brukeren (on delete cascade)
    await admin.auth.admin.deleteUser(bruker.id)
    return svar(500, { feil: error.message })
  }
  return svar(200, { id: bruker.id })
}

/** Læreren får et eget rom med samme navn som brukernavnet. */
async function opprettLaerer(brukernavn: unknown, passord: unknown) {
  const bruker = await lagBruker(brukernavn, passord, 'laerer')
  if ('feil' in bruker) return bruker.feil

  const navn = (brukernavn as string).trim().toLowerCase()
  const { error } = await admin.from('rooms').insert({ name: navn, owner_id: bruker.id })
  if (error) {
    await admin.auth.admin.deleteUser(bruker.id)
    return svar(500, { feil: error.message })
  }
  return svar(200, { id: bruker.id })
}

/** Hindrer at funksjonen endrer spillere i andre rom, eller andre brukere enn spillere. */
async function erSpiller(id: unknown, rom: string) {
  if (typeof id !== 'string') return false
  const { data } = await admin.from('players').select('id').eq('id', id).eq('room_id', rom).maybeSingle()
  return data !== null
}

/** Finner læreren som eier rommet. Gir `null` for ukjente rom og for rommet til hovedadmin, som ikke kan endres herfra. */
async function finnLaerer(rom: unknown) {
  if (typeof rom !== 'string') return null
  const { data: rad } = await admin.from('rooms').select('owner_id').eq('id', rom).maybeSingle()
  if (!rad) return null
  const { data, error } = await admin.auth.admin.getUserById(rad.owner_id)
  if (error || data.user?.app_metadata.role !== 'laerer') return null
  return rad.owner_id as string
}

async function settPassord(id: string, passord: string) {
  const { error } = await admin.auth.admin.updateUserById(id, { password: passord })
  if (error) return svar(400, { feil: error.message })

  const { error: lagreFeil } = await admin
    .from('player_credentials')
    .upsert({ user_id: id, password_plain: passord })
  if (lagreFeil) {
    return svar(500, { feil: `Passordet ble byttet, men ikke lagret i oversikten: ${lagreFeil.message}` })
  }
  return svar(200, { ok: true })
}

async function byttPassord(rom: string, id: unknown, passord: unknown) {
  if (typeof passord !== 'string') return svar(400, { feil: 'Passord må fylles ut.' })
  if (!(await erSpiller(id, rom))) return svar(404, { feil: 'Fant ikke spilleren.' })
  return settPassord(id as string, passord)
}

async function byttLaererpassord(rom: unknown, passord: unknown) {
  if (typeof passord !== 'string') return svar(400, { feil: 'Passord må fylles ut.' })
  const laerer = await finnLaerer(rom)
  if (!laerer) return svar(404, { feil: 'Fant ikke læreren.' })
  return settPassord(laerer, passord)
}

async function slett(rom: string, id: unknown) {
  if (!(await erSpiller(id, rom))) return svar(404, { feil: 'Fant ikke spilleren.' })
  const { error } = await admin.auth.admin.deleteUser(id as string)
  if (error) return svar(500, { feil: error.message })
  return svar(200, { ok: true })
}

/** Sletter læreren, rommet og alle spillerne i det. Spillerne må bort først, ellers nekter databasen å slette rommet. */
async function slettLaerer(rom: unknown) {
  const laerer = await finnLaerer(rom)
  if (!laerer) return svar(404, { feil: 'Fant ikke læreren.' })

  // Demorommet har boter uten innlogging, og ville ellers hindret at rommet slettes
  const { error: demoFeil } = await admin.rpc('moc_stop_demo', { p_room: rom })
  if (demoFeil) return svar(500, { feil: demoFeil.message })

  const { data: spillere, error } = await admin.from('players').select('id').eq('room_id', rom as string)
  if (error) return svar(500, { feil: error.message })
  for (const spiller of spillere) {
    const { error: spillerFeil } = await admin.auth.admin.deleteUser(spiller.id)
    if (spillerFeil) return svar(500, { feil: spillerFeil.message })
  }

  // Rommet, klanene og rundene slettes sammen med brukeren (on delete cascade)
  const { error: laererFeil } = await admin.auth.admin.deleteUser(laerer)
  if (laererFeil) return svar(500, { feil: laererFeil.message })
  return svar(200, { ok: true })
}

const KLANNAVN = [
  'Kvadratklanen', 'De Ukjente', 'Brøkbrigaden', 'Team Pi', 'Parabolene',
  'Rotfolket', 'Fellesnevnerne', 'Faktorflokken', 'Team X', 'Stigningstallene',
]
const KLANFARGER = ['#d9483b', '#2f7fd1', '#e2a11b', '#2ea26f', '#8a56c9', '#e0702a', '#19a3a8', '#d44c9c', '#7f8c2d', '#5d6fd6']

async function rundePagar(rom: string) {
  const { data } = await admin
    .from('rounds')
    .select('id')
    .eq('room_id', rom)
    .gt('ends_at', new Date().toISOString())
    .maybeSingle()
  return data !== null
}

/**
 * Lager nye klaner i rommet og fordeler spillerne som er med i neste runde. De andre mister klanen sin.
 * Balansert (standard) gir klaner med omtrent lik samlet styrke, ut fra statistikken fra tidligere runder.
 */
async function fordelKlaner(rom: string, storrelse: unknown, fordeling: unknown) {
  if (typeof storrelse !== 'number' || storrelse < 1) return svar(400, { feil: 'Ugyldig klanstørrelse.' })
  if (fordeling !== undefined && fordeling !== 'balansert' && fordeling !== 'tilfeldig') {
    return svar(400, { feil: 'Ukjent fordeling.' })
  }
  if (await rundePagar(rom)) return svar(400, { feil: 'Klanene kan ikke fordeles mens en runde pågår.' })

  const { data: spillere, error } = await admin.from('players').select('id').eq('room_id', rom).eq('in_next_round', true)
  if (error) return svar(500, { feil: error.message })
  if (!spillere.length) return svar(400, { feil: 'Ingen spillere er valgt til neste runde.' })

  const antall = Math.ceil(spillere.length / storrelse)
  if (antall > KLANNAVN.length) return svar(400, { feil: `Det kan være høyst ${KLANNAVN.length} klaner. Velg større klaner.` })

  let grupper: string[][]
  if (fordeling === 'tilfeldig') {
    grupper = fordelTilfeldig(spillere.map((s) => s.id), antall)
  } else {
    const { data: styrker, error: styrkeFeil } = await admin.rpc('moc_player_strengths', { p_room: rom })
    if (styrkeFeil) return svar(500, { feil: styrkeFeil.message })
    const styrke = new Map((styrker as { player_id: string; strength: number }[]).map((r) => [r.player_id, Number(r.strength)]))
    grupper = fordelBalansert(spillere.map((s) => ({ id: s.id, styrke: styrke.get(s.id) ?? 0 })), antall)
  }

  const { error: slettFeil } = await admin.from('clans').delete().eq('room_id', rom)
  if (slettFeil) return svar(500, { feil: slettFeil.message })

  const { data: klaner, error: klanFeil } = await admin
    .from('clans')
    .insert(KLANNAVN.slice(0, antall).map((name, i) => ({ name, color: KLANFARGER[i], room_id: rom })))
    .select('id')
  if (klanFeil) return svar(500, { feil: klanFeil.message })

  const resultater = await Promise.all(
    grupper.map((ider, i) => admin.from('players').update({ clan_id: klaner[i].id }).in('id', ider)),
  )
  const feil = resultater.find((r) => r.error)?.error
  if (feil) return svar(500, { feil: feil.message })
  return svar(200, { ok: true })
}

async function settKlan(rom: string, id: unknown, klan: unknown) {
  if (!(await erSpiller(id, rom))) return svar(404, { feil: 'Fant ikke spilleren.' })
  if (await rundePagar(rom)) return svar(400, { feil: 'Klaner kan ikke endres mens en runde pågår.' })
  if (klan) {
    if (typeof klan !== 'string') return svar(400, { feil: 'Ugyldig klan.' })
    const { data } = await admin.from('clans').select('id').eq('id', klan).eq('room_id', rom).maybeSingle()
    if (!data) return svar(404, { feil: 'Fant ikke klanen.' })
  }
  const { error } = await admin.from('players').update({ clan_id: klan || null }).eq('id', id as string)
  if (error) return svar(500, { feil: error.message })
  return svar(200, { ok: true })
}

/** Gjelder fra neste runde, så det er trygt mens en runde pågår. Klanen ryddes når runden startes. */
async function settMed(rom: string, id: unknown, med: unknown) {
  if (typeof med !== 'boolean') return svar(400, { feil: 'Ugyldig valg.' })
  if (!(await erSpiller(id, rom))) return svar(404, { feil: 'Fant ikke spilleren.' })
  const { error } = await admin.from('players').update({ in_next_round: med }).eq('id', id as string)
  if (error) return svar(500, { feil: error.message })
  return svar(200, { ok: true })
}

/** Hindrer at funksjonen endrer mapper i andre rom. */
async function erMappe(id: unknown, rom: string) {
  if (typeof id !== 'string') return false
  const { data } = await admin.from('folders').select('id').eq('id', id).eq('room_id', rom).maybeSingle()
  return data !== null
}

/** Gir det trimmede navnet, eller `null` hvis det ikke er gyldig. */
function mappenavn(navn: unknown) {
  if (typeof navn !== 'string') return null
  const trimmet = navn.trim()
  return trimmet.length >= 1 && trimmet.length <= 40 ? trimmet : null
}

const FINNES_ALLEREDE = '23505'

async function opprettMappe(rom: string, navn: unknown) {
  const gyldig = mappenavn(navn)
  if (!gyldig) return svar(400, { feil: 'Mappenavnet må ha 1–40 tegn.' })
  const { data, error } = await admin.from('folders').insert({ room_id: rom, name: gyldig }).select('id').single()
  if (error?.code === FINNES_ALLEREDE) return svar(409, { feil: 'Det finnes allerede en mappe med det navnet.' })
  if (error) return svar(500, { feil: error.message })
  return svar(200, { id: data.id })
}

async function endreMappe(rom: string, mappe: unknown, navn: unknown) {
  const gyldig = mappenavn(navn)
  if (!gyldig) return svar(400, { feil: 'Mappenavnet må ha 1–40 tegn.' })
  if (!(await erMappe(mappe, rom))) return svar(404, { feil: 'Fant ikke mappen.' })
  const { error } = await admin.from('folders').update({ name: gyldig }).eq('id', mappe as string).eq('room_id', rom)
  if (error?.code === FINNES_ALLEREDE) return svar(409, { feil: 'Det finnes allerede en mappe med det navnet.' })
  if (error) return svar(500, { feil: error.message })
  return svar(200, { ok: true })
}

/** Spillerne i mappen slettes ikke, men havner i «Uten mappe» (on delete set null). */
async function slettMappe(rom: string, mappe: unknown) {
  if (!(await erMappe(mappe, rom))) return svar(404, { feil: 'Fant ikke mappen.' })
  const { error } = await admin.from('folders').delete().eq('id', mappe as string).eq('room_id', rom)
  if (error) return svar(500, { feil: error.message })
  return svar(200, { ok: true })
}

/** Flytter én eller flere spillere til en mappe. Uten mappe (`null`) havner de i «Uten mappe». */
async function settMappe(rom: string, ider: unknown, mappe: unknown) {
  if (!Array.isArray(ider) || ider.length === 0 || ider.length > 1000 || ider.some((id) => typeof id !== 'string')) {
    return svar(400, { feil: 'Velg minst én spiller.' })
  }
  if (mappe && !(await erMappe(mappe, rom))) return svar(404, { feil: 'Fant ikke mappen.' })

  const unike = [...new Set(ider as string[])]
  const { count, error: tellFeil } = await admin
    .from('players')
    .select('id', { count: 'exact', head: true })
    .eq('room_id', rom)
    .in('id', unike)
  if (tellFeil) return svar(500, { feil: tellFeil.message })
  if (count !== unike.length) return svar(404, { feil: 'Fant ikke spilleren.' })

  const { error } = await admin.from('players').update({ folder_id: mappe || null }).eq('room_id', rom).in('id', unike)
  if (error) return svar(500, { feil: error.message })
  return svar(200, { ok: true })
}

/**
 * Velger alle spillerne i mappen, og bare dem, til neste runde. Uten mappe (`null`) gjelder det spillerne uten mappe.
 * Gjelder fra neste runde, så det er trygt mens en runde pågår, slik som sett-med.
 */
async function velgMappeTilRunde(rom: string, mappe: unknown) {
  if (mappe && !(await erMappe(mappe, rom))) return svar(404, { feil: 'Fant ikke mappen.' })

  const med = admin.from('players').update({ in_next_round: true }).eq('room_id', rom)
  const ute = admin.from('players').update({ in_next_round: false }).eq('room_id', rom)
  // Mappen er sjekket mot databasen over, så id-en er trygg å sette inn i filteret
  const [medSvar, uteSvar] = await Promise.all(
    mappe
      ? [med.eq('folder_id', mappe as string), ute.or(`folder_id.is.null,folder_id.neq.${mappe}`)]
      : [med.is('folder_id', null), ute.not('folder_id', 'is', null)],
  )
  const feil = medSvar.error ?? uteSvar.error
  if (feil) return svar(500, { feil: feil.message })
  return svar(200, { ok: true })
}

/** Sjekker temaene læreren valgte, og gir dem i fast rekkefølge. Uten temaer brukes alle. */
function sjekkTemaer(temaer: unknown): { temaer: string[] } | { feil: Response } {
  const valgte = temaer === undefined ? [...TEMAER] : temaer
  if (!Array.isArray(valgte) || valgte.some((t) => !(TEMAER as readonly unknown[]).includes(t))) {
    return { feil: svar(400, { feil: 'Ukjent tema.' }) }
  }
  if (valgte.length === 0) return { feil: svar(400, { feil: 'Velg minst ett tema.' }) }
  return { temaer: TEMAER.filter((t) => valgte.includes(t)) }
}

/** `pirater` skrur piratene av eller på for runden (spill-pirater.sql). Uten verdien er de på. */
async function startRunde(rom: string, minutter: unknown, temaer: unknown, pirater: unknown) {
  if (typeof minutter !== 'number' || minutter < 1 || minutter > 180) return svar(400, { feil: 'Ugyldig rundelengde.' })
  if (pirater !== undefined && typeof pirater !== 'boolean') return svar(400, { feil: 'Ugyldig valg for pirater.' })
  // Uten temaer brukes alle, så eldre versjoner av adminsiden fortsatt virker
  const valgte = sjekkTemaer(temaer)
  if ('feil' in valgte) return valgte.feil
  const { error } = await admin.rpc('moc_start_round', {
    p_room: rom,
    p_minutes: Math.round(minutter),
    p_topics: valgte.temaer,
    p_pirates: pirater ?? true,
  })
  if (error) return svar(error.code === 'P0001' ? 400 : 500, { feil: error.message })
  return svar(200, { ok: true })
}

type Demovalg = {
  boter: unknown
  klaner: unknown
  minutter: unknown
  tempo: unknown
  skjev: unknown
  temaer: unknown
  pirater: unknown
}

const erHeltall = (verdi: unknown): verdi is number => typeof verdi === 'number' && Number.isInteger(verdi)

/**
 * Bare for hovedadmin. Starter en demorunde i demorommet til rommet (spill-demo.sql). Botene spiller av seg selv, og blander seg aldri med
 * spillerne i rommet. En demo som allerede finnes, erstattes. Databasen sjekker grensene for tallene.
 */
async function startDemo(rom: string, valg: Demovalg) {
  const { boter, klaner, minutter, tempo, skjev, temaer, pirater } = valg
  if (!erHeltall(boter) || !erHeltall(klaner) || !erHeltall(minutter) || !erHeltall(tempo)) {
    return svar(400, { feil: 'Ugyldige innstillinger for demorunden.' })
  }
  if (skjev !== undefined && typeof skjev !== 'boolean') return svar(400, { feil: 'Ugyldig valg for skjev kamp.' })
  if (pirater !== undefined && typeof pirater !== 'boolean') return svar(400, { feil: 'Ugyldig valg for pirater.' })
  const valgte = sjekkTemaer(temaer)
  if ('feil' in valgte) return valgte.feil
  const { error } = await admin.rpc('moc_start_demo', {
    p_room: rom,
    p_bots: boter,
    p_clans: klaner,
    p_minutes: minutter,
    p_tempo: tempo,
    p_skewed: skjev ?? false,
    p_topics: valgte.temaer,
    p_pirates: pirater ?? true,
  })
  return rpcSvar(null, error)
}

/** Sletter demorommet med botene, klanene og runden. Gjør ingenting når det ikke finnes noen demo. */
async function slettDemo(rom: string) {
  const { error } = await admin.rpc('moc_stop_demo', { p_room: rom })
  return rpcSvar(null, error)
}

/** Demorommet til rommet, eller `null` når rommet ikke har noen demo. */
async function finnDemorom(rom: string) {
  const { data } = await admin.from('rooms').select('id').eq('demo_of', rom).maybeSingle()
  return (data?.id as string | undefined) ?? null
}

/**
 * Nullstiller forrige runde i rommet, så spillerne ser de nye lagene og kan sette seg sammen før runden starter.
 * Databasen avviser det mens en runde pågår, og når rommet ikke har klaner.
 */
async function visLagene(rom: string) {
  const { error } = await admin.rpc('moc_show_teams', { p_room: rom })
  if (error) return svar(error.code === 'P0001' ? 400 : 500, { feil: error.message })
  return svar(200, { ok: true })
}

async function avsluttRunde(rom: string) {
  const { error } = await admin.rpc('moc_end_round', { p_room: rom })
  if (error) return svar(500, { feil: error.message })
  return svar(200, { ok: true })
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Egne feilmeldinger fra databasen (P0001) vises til læreren. */
function rpcSvar(data: unknown, error: { code?: string; message: string } | null) {
  if (!error) return svar(200, (data ?? { ok: true }) as Record<string, unknown>)
  return svar(error.code === 'P0001' ? 400 : 500, { feil: error.message })
}

/**
 * Læreren griper inn i runden som pågår i rommet, for å jevne ut en skjev kamp. Databasen sjekker at klanen eller
 * området hører til runden i rommet (spill-sabotasje.sql). Spillerne ser inngrepet som en hendelse i spillet.
 */
async function saboter(rom: string, inngrep: unknown, klan: unknown, omrade: unknown, minutter: unknown) {
  const gyldigKlan = typeof klan === 'string' && UUID.test(klan)
  switch (inngrep) {
    case 'forsyninger': {
      if (!gyldigKlan) return svar(400, { feil: 'Velg en klan.' })
      const { data, error } = await admin.rpc('moc_sabotage_supplies', { p_room: rom, p_clan: klan })
      return rpcSvar(data, error)
    }
    case 'storm': {
      if (!gyldigKlan) return svar(400, { feil: 'Velg en klan.' })
      if (typeof minutter !== 'number' || !Number.isInteger(minutter)) return svar(400, { feil: 'Ugyldig varighet.' })
      const { data, error } = await admin.rpc('moc_sabotage_storm', { p_room: rom, p_clan: klan, p_minutes: minutter })
      return rpcSvar(data, error)
    }
    case 'jordskjelv': {
      if (typeof omrade !== 'string') return svar(400, { feil: 'Velg et område.' })
      const { data, error } = await admin.rpc('moc_sabotage_earthquake', { p_room: rom, p_region: omrade })
      return rpcSvar(data, error)
    }
    default:
      return svar(400, { feil: 'Ukjent inngrep.' })
  }
}

const LAERERHANDLINGER = ['opprett-laerer', 'bytt-laererpassord', 'slett-laerer']
const DEMOHANDLINGER = ['start-demo', 'slett-demo']

/** En lærer får alltid sitt eget rom. Hovedadmin kan velge et annet, og får ellers sitt eget. Aldri et demorom. */
async function finnRom(bruker: string, hovedadmin: boolean, onsket: unknown) {
  const sporring = admin.from('rooms').select('id').is('demo_of', null)
  const { data } =
    hovedadmin && typeof onsket === 'string'
      ? await sporring.eq('id', onsket).maybeSingle()
      : await sporring.eq('owner_id', bruker).maybeSingle()
  return (data?.id as string | undefined) ?? null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return svar(405, { feil: 'Bare POST er tillatt.' })

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const { data, error } = await admin.auth.getUser(token)
  if (error || !data.user) return svar(401, { feil: 'Du må være innlogget.' })
  const rolle = data.user.app_metadata.role
  if (rolle !== 'admin' && rolle !== 'laerer') return svar(403, { feil: 'Bare admin har tilgang.' })
  const hovedadmin = rolle === 'admin'

  let innhold: Record<string, unknown>
  try {
    innhold = await req.json()
  } catch {
    return svar(400, { feil: 'Ugyldig forespørsel.' })
  }

  // Lærerne styres bare av hovedadmin
  if (LAERERHANDLINGER.includes(innhold.handling as string) && !hovedadmin) {
    return svar(403, { feil: 'Bare hovedadmin har tilgang.' })
  }
  switch (innhold.handling) {
    case 'opprett-laerer':
      return opprettLaerer(innhold.brukernavn, innhold.passord)
    case 'bytt-laererpassord':
      return byttLaererpassord(innhold.rom, innhold.passord)
    case 'slett-laerer':
      return slettLaerer(innhold.rom)
  }

  // Demorunder (spill-demo.sql) er bare for hovedadmin
  if ((innhold.demo === true || DEMOHANDLINGER.includes(innhold.handling as string)) && !hovedadmin) {
    return svar(403, { feil: 'Bare hovedadmin kan kjøre demorunder.' })
  }

  const rom = await finnRom(data.user.id, hovedadmin, innhold.rom)
  if (!rom) return svar(404, { feil: 'Fant ikke rommet.' })

  // Med `demo: true` gjelder handlingen demorunden til rommet. Bare runden kan styres der: botene endres ikke herfra.
  if (innhold.demo === true) {
    const demorom = await finnDemorom(rom)
    if (!demorom) return svar(404, { feil: 'Fant ikke demorunden.' })
    switch (innhold.handling) {
      case 'avslutt-runde':
        return avsluttRunde(demorom)
      case 'saboter':
        return saboter(demorom, innhold.inngrep, innhold.klan, innhold.omrade, innhold.minutter)
      default:
        return svar(400, { feil: 'Handlingen kan ikke brukes i en demorunde.' })
    }
  }

  switch (innhold.handling) {
    case 'opprett':
      return opprett(rom, innhold.brukernavn, innhold.passord, innhold.mappe)
    case 'bytt-passord':
      return byttPassord(rom, innhold.id, innhold.passord)
    case 'slett':
      return slett(rom, innhold.id)
    case 'fordel-klaner':
      return fordelKlaner(rom, innhold.storrelse, innhold.fordeling)
    case 'sett-klan':
      return settKlan(rom, innhold.id, innhold.klan)
    case 'sett-med':
      return settMed(rom, innhold.id, innhold.med)
    case 'opprett-mappe':
      return opprettMappe(rom, innhold.navn)
    case 'endre-mappe':
      return endreMappe(rom, innhold.mappe, innhold.navn)
    case 'slett-mappe':
      return slettMappe(rom, innhold.mappe)
    case 'sett-mappe':
      return settMappe(rom, innhold.ider ?? (innhold.id === undefined ? undefined : [innhold.id]), innhold.mappe)
    case 'velg-mappe-til-runde':
      return velgMappeTilRunde(rom, innhold.mappe)
    case 'vis-lagene':
      return visLagene(rom)
    case 'start-runde':
      return startRunde(rom, innhold.minutter, innhold.temaer, innhold.pirater)
    case 'avslutt-runde':
      return avsluttRunde(rom)
    case 'saboter':
      return saboter(rom, innhold.inngrep, innhold.klan, innhold.omrade, innhold.minutter)
    case 'start-demo':
      return startDemo(rom, innhold as Demovalg)
    case 'slett-demo':
      return slettDemo(rom)
    default:
      return svar(400, { feil: 'Ukjent handling.' })
  }
})
