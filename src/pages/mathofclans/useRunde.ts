import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.ts'

export type Runde = { id: string; started_at: string; ends_at: string }
export type Klan = { id: string; name: string; color: string }
export type Spiller = { id: string; username: string; clan_id: string | null }
export type Omradestatus = {
  region_id: string
  clan_id: string | null
  defenders: number
  owned_since: string
  /** Når piratene tok området, eller `null` når de ikke holder det (spill-pirater.sql). */
  pirates_since: string | null
}
export type Hendelse = { id: string; message: string; created_at: string }
/**
 * En animasjon som skal vises på kartet. Kommer bare via sanntid, så gamle hendelser spilles ikke av på nytt.
 * Nuker og jordskjelv treffer ett område (region_id). Storm og forsyninger treffer alle områdene til en klan (clan_id).
 * Piratene varsles 5 sekunder før de går i land (pirater_varsel), og kommer fra havet eller fra source_region_id.
 */
export type Effekt = {
  id: string
  effect: 'nuke_hit' | 'nuke_intercepted' | 'jordskjelv' | 'storm' | 'forsyninger' | 'pirater_varsel' | 'pirater' | 'pirater_jaget'
  region_id: string | null
  clan_id: string | null
  /** Området piratene rykker fram fra. `null` når de kommer fra havet. */
  source_region_id?: string | null
  /** Når klienten fikk hendelsen (Date.now()). Nedtellingen før piratangrepet regnes herfra, ikke fra serverens klokke. */
  mottatt: number
}
const KARTEFFEKTER = new Set<string>([
  'nuke_hit',
  'nuke_intercepted',
  'jordskjelv',
  'storm',
  'forsyninger',
  'pirater_varsel',
  'pirater',
  'pirater_jaget',
])
/** En tidsbegrenset effekt på en klan, lagt på av læreren (spill-sabotasje.sql). Virker til `until`. */
export type Klaneffekt = { id: string; clan_id: string; kind: 'storm'; until: string }
export type Spillerstatus = {
  soldiers: number
  gold: number
  correct: number
  wrong: number
  cooldown_until: string | null
}

export type Tilstand = {
  runde: Runde | null
  klaner: Klan[]
  spillere: Spiller[]
  omrader: Record<string, Omradestatus>
  hendelser: Hendelse[]
  status: Spillerstatus | null
  /** Områdene der klanen din har missilforsvar. RLS skjuler forsvaret til andre klaner. */
  missilforsvar: string[]
  /** Sekunder hver klan har eid områder den ikke lenger eier. Tiden for områdene den eier nå, kommer i tillegg. */
  poeng: Record<string, number>
  /** Antall spillere i hver klan da runden startet. Gir bonusen for klaner med færre spillere (klanbonus.ts). */
  klanstorrelser: Record<string, number>
  /** Stormer og andre tidsbegrensede effekter i runden, også dem som er over. Sjekk `until` mot klokka. */
  klaneffekter: Klaneffekt[]
}

const TOM: Tilstand = {
  runde: null,
  klaner: [],
  spillere: [],
  omrader: {},
  hendelser: [],
  status: null,
  missilforsvar: [],
  poeng: {},
  klanstorrelser: {},
  klaneffekter: [],
}

/** Klokka, oppdatert hvert sekund. */
export function useNaa() {
  const [naa, setNaa] = useState(() => Date.now())
  useEffect(() => {
    const tidtaker = setInterval(() => setNaa(Date.now()), 1000)
    return () => clearInterval(tidtaker)
  }, [])
  return naa
}

/**
 * Finner rommet som skal vises. Gir `null` når det ikke finnes noe å vise (f.eks. ingen demorunde), og kaster en
 * feil med meldingen som skal vises når noe gikk galt. Må være stabil (useCallback), ellers hentes alt hele tiden.
 */
export type Romkilde = () => Promise<string | null>

/** Rommet til den innloggede. RLS skjuler de andre rommene, men hovedadmin ser alle og må derfor velge sitt eget. */
async function mittRom() {
  const { data, error } = await supabase.rpc('moc_my_room')
  if (error) throw new Error('Kunne ikke hente spillet. Prøver igjen snart.')
  if (!data) throw new Error('Brukeren din hører ikke til noe rom.')
  return data as string
}

/**
 * Holder spilltilstanden oppdatert med sanntidsendringer. Henter alt på nytt av og til i tilfelle noe glipper.
 * Viser rommet til den innloggede, eller rommet `romkilde` gir (demorunden).
 */
export function useRunde(spillerId: string, romkilde: Romkilde = mittRom) {
  const [tilstand, setTilstand] = useState<Tilstand>(TOM)
  const [lastet, setLastet] = useState(false)
  const [feil, setFeil] = useState('')
  const [effekter, setEffekter] = useState<Effekt[]>([])
  const rundeId = useRef<string | null>(null)

  const oppdaterForsvar = useCallback(async () => {
    const { data } = await supabase.from('round_missile_defenses').select('round_id, region_id')
    if (data) {
      setTilstand((t) => ({ ...t, missilforsvar: data.filter((rad) => rad.round_id === t.runde?.id).map((rad) => rad.region_id) }))
    }
  }, [])

  // Skatten legges til av serveren hvert minutt, så gullet hentes på nytt når skattemeldingen kommer
  const oppdaterStatus = useCallback(async () => {
    const runde = rundeId.current
    if (!runde) return
    const { data } = await supabase
      .from('player_stats')
      .select('soldiers, gold, correct, wrong, cooldown_until')
      .eq('round_id', runde)
      .eq('player_id', spillerId)
      .maybeSingle()
    if (data) setTilstand((t) => (t.runde?.id === runde ? { ...t, status: data } : t))
  }, [spillerId])

  const hent = useCallback(async () => {
    // Hvert rom har sitt eget spill
    let rom: string | null
    try {
      rom = await romkilde()
    } catch (e) {
      setFeil(e instanceof Error ? e.message : 'Kunne ikke hente spillet. Prøver igjen snart.')
      return
    }
    if (!rom) {
      rundeId.current = null
      setFeil('')
      setTilstand(TOM)
      setLastet(true)
      return
    }
    const [rundeSvar, klanSvar, spillerSvar] = await Promise.all([
      supabase.from('rounds').select('id, started_at, ends_at').eq('room_id', rom).order('started_at', { ascending: false }).limit(1).maybeSingle(),
      supabase.from('clans').select('id, name, color').eq('room_id', rom).order('name'),
      supabase.from('players').select('id, username, clan_id').eq('room_id', rom).order('username'),
    ])
    if (rundeSvar.error || klanSvar.error || spillerSvar.error) {
      setFeil('Kunne ikke hente spillet. Prøver igjen snart.')
      return
    }

    const runde = rundeSvar.data
    const [omradeSvar, hendelseSvar, statusSvar, forsvarSvar, poengSvar, storrelseSvar, effektSvar] = runde
      ? await Promise.all([
          supabase.from('round_regions').select('region_id, clan_id, defenders, owned_since, pirates_since').eq('round_id', runde.id),
          supabase.from('round_events').select('id, message, created_at').eq('round_id', runde.id).order('created_at', { ascending: false }).limit(8),
          supabase.from('player_stats').select('soldiers, gold, correct, wrong, cooldown_until').eq('round_id', runde.id).eq('player_id', spillerId).maybeSingle(),
          supabase.from('round_missile_defenses').select('region_id').eq('round_id', runde.id),
          supabase.from('round_scores').select('clan_id, seconds').eq('round_id', runde.id),
          // Tom før spill-klanstorrelse.sql er kjørt, og for runder som startet før det. Da får ingen klan bonus.
          supabase.from('round_clans').select('clan_id, players').eq('round_id', runde.id),
          // Gir en feil før spill-sabotasje.sql er kjørt. Da er det heller ingen stormer.
          supabase.from('round_clan_effects').select('id, clan_id, kind, until').eq('round_id', runde.id),
        ])
      : [null, null, null, null, null, null, null]

    rundeId.current = runde?.id ?? null
    setFeil('')
    setTilstand({
      runde,
      klaner: klanSvar.data,
      spillere: spillerSvar.data,
      omrader: Object.fromEntries((omradeSvar?.data ?? []).map((o) => [o.region_id, o])),
      hendelser: hendelseSvar?.data ?? [],
      status: statusSvar?.data ?? null,
      missilforsvar: (forsvarSvar?.data ?? []).map((rad) => rad.region_id),
      poeng: Object.fromEntries((poengSvar?.data ?? []).map((rad) => [rad.clan_id, Number(rad.seconds)])),
      klanstorrelser: Object.fromEntries((storrelseSvar?.data ?? []).map((rad) => [rad.clan_id, rad.players])),
      klaneffekter: (effektSvar?.data ?? []) as Klaneffekt[],
    })
    setLastet(true)
  }, [spillerId, romkilde])

  useEffect(() => {
    void hent()
    const tidtaker = setInterval(() => void hent(), 30000)

    const kanal = supabase
      .channel('math-of-clans')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rounds' }, () => void hent())
      // «Vis lagene» endrer rommet, så alle henter de nye klanene, også når det ikke fantes noen runde å slette
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms' }, () => void hent())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'round_regions' }, ({ new: rad }) => {
        // Hovedadmin får endringer fra alle rom, så bare runden som vises, slipper gjennom
        const omrade = rad as Omradestatus & { round_id: string }
        setTilstand((t) => (omrade.round_id === t.runde?.id ? { ...t, omrader: { ...t.omrader, [omrade.region_id]: omrade } } : t))
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'round_scores' }, ({ new: rad }) => {
        const poeng = rad as { round_id?: string; clan_id?: string; seconds?: number | string }
        if (!poeng.clan_id || poeng.round_id !== rundeId.current) return
        const klan = poeng.clan_id
        setTilstand((t) => ({ ...t, poeng: { ...t.poeng, [klan]: Number(poeng.seconds) } }))
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'round_clan_effects' }, ({ new: rad }) => {
        const effekt = rad as Klaneffekt & { round_id: string }
        if (effekt.round_id !== rundeId.current) return
        setTilstand((t) => ({ ...t, klaneffekter: [...t.klaneffekter.filter((e) => e.id !== effekt.id), effekt] }))
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'round_events' }, ({ new: rad }) => {
        if (rad.round_id !== rundeId.current) return
        setTilstand((t) => ({ ...t, hendelser: [rad as Hendelse, ...t.hendelser].slice(0, 8) }))
        // Skatten, forsyningene og belønningen for å jage pirater legges til av serveren, så soldatene og gullet hentes på nytt
        if (rad.effect === 'skatt' || rad.effect === 'forsyninger' || rad.effect === 'pirater_jaget') void oppdaterStatus()
        if (rad.effect === 'skatt') return
        if (KARTEFFEKTER.has(rad.effect)) {
          const effekt = { ...(rad as Omit<Effekt, 'mottatt'>), mottatt: Date.now() }
          setEffekter((liste) => [
            // Varselet er over når piratene har gått i land
            ...liste.filter((e) => !(effekt.effect === 'pirater' && e.effect === 'pirater_varsel' && e.region_id === effekt.region_id)),
            effekt,
          ])
        }
        // Kjøp av missilforsvar gir ingen hendelse, så lagkameratenes kjøp fanges opp her eller av den jevnlige hentingen
        void oppdaterForsvar()
      })
      .subscribe()

    return () => {
      clearInterval(tidtaker)
      void supabase.removeChannel(kanal)
    }
  }, [hent, oppdaterForsvar, oppdaterStatus])

  const settStatus = useCallback((status: Spillerstatus) => {
    setTilstand((t) => ({ ...t, status }))
  }, [])

  const fjernEffekt = useCallback((id: string) => {
    setEffekter((liste) => liste.filter((e) => e.id !== id))
  }, [])

  return { tilstand, lastet, feil, settStatus, hent, effekter, fjernEffekt, oppdaterForsvar }
}
