import { useEffect, useState, type CSSProperties } from 'react'
import { supabase } from './supabase.ts'
import type { Klan, Spiller } from './useRunde.ts'

/**
 * Tellerne kommer fra spill-utmerkelser.sql. Før den er kjørt, finnes bare correct og wrong, så de andre er valgfrie,
 * og utmerkelsene for dem vises ikke.
 */
type Statistikk = {
  player_id: string
  correct: number
  wrong: number
  soldiers_earned?: number
  gold_earned?: number
  regions_captured?: number
  nukes_hit?: number
  soldiers_fortified?: number
}

type Utmerkelse = {
  ikon: string
  navn: string
  beskrivelse: string
  verdi: (s: Statistikk) => number
  /** Avgjør mellom spillere med samme verdi. Er også den lik, deler spillerne utmerkelsen. */
  deretter?: (s: Statistikk) => number
  tekst: (s: Statistikk) => string
}

// Skarpskytteren krever litt, så én riktig av én ikke slår 18 riktige av 20
const MINST_SVAR = 5

const flertall = (antall: number, en: string, flere: string) => `${antall} ${antall === 1 ? en : flere}`
const treffprosent = (s: Statistikk) => (s.correct + s.wrong >= MINST_SVAR ? Math.round((100 * s.correct) / (s.correct + s.wrong)) : 0)

const UTMERKELSER: Utmerkelse[] = [
  {
    ikon: '🪖',
    navn: 'Rekrutteringssjef',
    beskrivelse: 'Flest soldater tjent på oppgaver',
    verdi: (s) => s.soldiers_earned ?? 0,
    tekst: (s) => flertall(s.soldiers_earned ?? 0, 'soldat', 'soldater'),
  },
  {
    ikon: '🏰',
    navn: 'Erobreren',
    beskrivelse: 'Flest områder erobret',
    verdi: (s) => s.regions_captured ?? 0,
    tekst: (s) => flertall(s.regions_captured ?? 0, 'område', 'områder'),
  },
  {
    ikon: '☢️',
    navn: 'Atomgeneral',
    beskrivelse: 'Flest nukes som traff',
    verdi: (s) => s.nukes_hit ?? 0,
    tekst: (s) => flertall(s.nukes_hit ?? 0, 'treff', 'treff'),
  },
  {
    ikon: '🧠',
    navn: 'Mattegeniet',
    beskrivelse: 'Flest riktige svar',
    verdi: (s) => s.correct,
    tekst: (s) => flertall(s.correct, 'riktig svar', 'riktige svar'),
  },
  {
    ikon: '🎯',
    navn: 'Skarpskytteren',
    beskrivelse: `Høyest treffprosent, minst ${MINST_SVAR} svar`,
    verdi: treffprosent,
    deretter: (s) => s.correct,
    tekst: (s) => `${treffprosent(s)} % (${s.correct} av ${s.correct + s.wrong})`,
  },
  {
    ikon: '🛡️',
    navn: 'Forsvareren',
    beskrivelse: 'Flest soldater brukt på å forsterke egne områder',
    verdi: (s) => s.soldiers_fortified ?? 0,
    tekst: (s) => flertall(s.soldiers_fortified ?? 0, 'soldat', 'soldater'),
  },
  {
    ikon: '💰',
    navn: 'Gullgraveren',
    beskrivelse: 'Mest gull tjent på oppgaver',
    verdi: (s) => s.gold_earned ?? 0,
    tekst: (s) => `${s.gold_earned ?? 0} gull`,
  },
]

/** Spillerne med høyest verdi. Utmerkelser som ingen har mer enn 0 i, gis ikke ut. */
function vinnere(utmerkelse: Utmerkelse, statistikk: Statistikk[]) {
  const deretter = utmerkelse.deretter ?? (() => 0)
  return statistikk.reduce<Statistikk[]>((liste, s) => {
    if (utmerkelse.verdi(s) <= 0) return liste
    const forrige = liste[0]
    if (!forrige) return [s]
    const forskjell = utmerkelse.verdi(s) - utmerkelse.verdi(forrige) || deretter(s) - deretter(forrige)
    if (forskjell > 0) return [s]
    return forskjell === 0 ? [...liste, s] : liste
  }, [])
}

type Props = {
  rundeId: string
  klaner: Klan[]
  spillere: Spiller[]
  spillerId: string
}

/** Vises på alle skjermene i rommet når runden er over, også hos læreren, og forsvinner når neste runde starter. */
export default function Utmerkelser({ rundeId, klaner, spillere, spillerId }: Props) {
  const [statistikk, setStatistikk] = useState<Statistikk[] | null>(null)

  useEffect(() => {
    let gjeldende = true
    async function hentStatistikk() {
      // Hovedadmin kan lese alle rom, så runden må velges
      const { data } = await supabase.from('player_stats').select('*').eq('round_id', rundeId)
      if (gjeldende && data) setStatistikk(data as Statistikk[])
    }
    void hentStatistikk()
    // Handlinger som var på vei da klokka gikk ut, kan bli lagret litt etter. Henter derfor en gang til.
    const tidtaker = setTimeout(() => void hentStatistikk(), 4000)
    return () => {
      gjeldende = false
      clearTimeout(tidtaker)
    }
  }, [rundeId])

  if (!statistikk) return null

  // Spillere som er slettet siden runden startet, har ikke noe navn å vise
  const kjente = statistikk.filter((s) => spillere.some((p) => p.id === s.player_id))
  const utdelt = UTMERKELSER.map((u) => ({ utmerkelse: u, vinnere: vinnere(u, kjente) })).filter((u) => u.vinnere.length > 0)
  if (utdelt.length === 0) return null

  return (
    <section className="moc-utmerkelser" aria-labelledby="moc-utmerkelser-tittel">
      <h2 id="moc-utmerkelser-tittel">Utmerkelser</h2>
      <ul className="moc-utmerkelser-liste">
        {utdelt.map(({ utmerkelse, vinnere: beste }, nr) => {
          const forsteKlan = klaner.find((k) => k.id === spillere.find((p) => p.id === beste[0].player_id)?.clan_id)
          const erMeg = beste.some((s) => s.player_id === spillerId)
          return (
            <li
              key={utmerkelse.navn}
              className={erMeg ? 'moc-utmerkelse moc-utmerkelse-meg' : 'moc-utmerkelse'}
              style={{ '--klanfarge': forsteKlan?.color, '--nr': nr } as CSSProperties}
            >
              <span className="moc-utmerkelse-ikon" aria-hidden="true">
                {utmerkelse.ikon}
              </span>
              <h3>{utmerkelse.navn}</h3>
              <p className="moc-utmerkelse-beskrivelse">{utmerkelse.beskrivelse}</p>
              <ul className="moc-utmerkelse-vinnere">
                {beste.map((s) => {
                  const spiller = spillere.find((p) => p.id === s.player_id)!
                  const klan = klaner.find((k) => k.id === spiller.clan_id)
                  return (
                    <li key={s.player_id}>
                      <span className="moc-utmerkelse-navn">
                        {klan && <span className="moc-prikk" style={{ background: klan.color }} aria-hidden="true" />}
                        {spiller.username}
                        {s.player_id === spillerId && <span className="moc-utmerkelse-deg"> (deg)</span>}
                      </span>
                      {klan && <span className="moc-utmerkelse-klan">{klan.name}</span>}
                    </li>
                  )
                })}
              </ul>
              <p className="moc-utmerkelse-tall">
                {utmerkelse.tekst(beste[0])}
                {beste.length > 1 && ' hver'}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
