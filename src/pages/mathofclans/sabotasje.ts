import { useState } from 'react'
import type { Handling } from './Spillskjerm.tsx'
import type { Klan, Klaneffekt } from './useRunde.ts'

// Bestemmes på serveren (spill-sabotasje.sql). Her står de bare for å kunne vises.
export const FORSYNINGER_PER_SPILLER = 30
export const STORMLENGDER = [1, 2, 3, 5]

export type Inngrep = 'forsyninger' | 'jordskjelv' | 'storm'

/** En klan i stillingen, sortert med den ledende først. */
export type Plassering = { klan: Klan; poeng: number; omrader: number }

/** Sekunder igjen av stormen til hver klan som er rammet nå. */
export function aktiveStormer(effekter: Klaneffekt[], naa: number) {
  const stormer: Record<string, number> = {}
  for (const effekt of effekter) {
    const igjen = (Date.parse(effekt.until) - naa) / 1000
    if (effekt.kind === 'storm' && igjen > 0) stormer[effekt.clan_id] = Math.max(igjen, stormer[effekt.clan_id] ?? 0)
  }
  return stormer
}

type Melding = { riktig: boolean; tekst: string }

/**
 * Tilstanden til lærerens inngrep. Ligger i Spillskjerm, fordi jordskjelvet sikter med kartet.
 * `administrer` mangler for spillerne, og da gjør ingenting her noe.
 */
export function useSabotasje(administrer: Handling | undefined) {
  const [valgt, setValgt] = useState<Inngrep>('forsyninger')
  const [sikter, setSikter] = useState(false)
  const [venter, setVenter] = useState(false)
  const [melding, setMelding] = useState<Melding | null>(null)

  async function utfor(innhold: Record<string, unknown>, sporsmal: string, ferdig: string) {
    if (!administrer || venter) return
    if (!window.confirm(sporsmal)) return
    setSikter(false)
    setVenter(true)
    setMelding(null)
    const { feil } = await administrer({ handling: 'saboter', ...innhold })
    setVenter(false)
    setMelding(feil ? { riktig: false, tekst: feil } : { riktig: true, tekst: ferdig })
  }

  function velg(inngrep: Inngrep) {
    setValgt(inngrep)
    setSikter(false)
    setMelding(null)
  }

  return { valgt, velg, sikter, setSikter, venter, melding, utfor }
}

export type Sabotasje = ReturnType<typeof useSabotasje>

/** Hvor mye den ledende klanen leder med, og om ledelsen er så stor at runden er i ferd med å bli avgjort. */
export function ledelse(liste: Plassering[], antallOmrader: number) {
  if (liste.length < 2) return null
  const [forste, andre] = liste
  const forsprang = forste.poeng - andre.poeng
  const grunner = [
    forste.omrader > antallOmrader / 2 && 'mer enn halvparten av områdene',
    // Uten minstegrensen ville 2 mot 1 poeng i starten av runden også gitt varsel
    forste.poeng >= 2 * andre.poeng && forsprang >= 5 && 'dobbelt så mange poeng som nestemann',
  ].filter((g): g is string => typeof g === 'string')
  return { forste, andre, forsprang, grunner }
}

export function klokke(sekunder: number) {
  const s = Math.max(0, Math.ceil(sekunder))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
