// Fordeler spillere på klaner. Ren logikk uten database, så den kan testes for seg (klaner.test.ts).
// I begge fordelingene varierer klanstørrelsene med høyst én spiller.

export type SpillerStyrke = { id: string; styrke: number }

function stokk<T>(liste: T[], tilfeldig: () => number) {
  const kopi = [...liste]
  for (let i = kopi.length - 1; i > 0; i--) {
    const j = Math.floor(tilfeldig() * (i + 1))
    ;[kopi[i], kopi[j]] = [kopi[j], kopi[i]]
  }
  return kopi
}

/** Stokker spillerne og deler dem ut etter tur. */
export function fordelTilfeldig(spillere: string[], antall: number, tilfeldig = Math.random): string[][] {
  const klaner: string[][] = Array.from({ length: antall }, () => [])
  stokk(spillere, tilfeldig).forEach((id, i) => klaner[i % antall].push(id))
  return klaner
}

/**
 * Klaner med færre spillere får flere soldater og mer gull per riktige svar: belønningen ganges med
 * største klan / denne klanen (moc_answer i supabase/spill-klanstorrelse.sql). De største klanene får faktor 1.
 */
export function storrelsesfaktorer(storrelser: number[]): number[] {
  const storst = Math.max(...storrelser)
  return storrelser.map((n) => (n > 0 ? storst / n : 1))
}

/**
 * Lager klaner med omtrent lik justert styrke: samlet styrke ganget med størrelsesfaktoren, siden en mindre klan får
 * mer igjen for hvert riktige svar. Den sterkeste spilleren som er igjen, går til klanen med lavest justert styrke
 * som har plass. Deretter byttes spillere mellom klaner så lenge det gjør to klaner jevnere.
 * Styrken får litt støy før sorteringen, så spillere med nesten lik styrke ikke havner sammen hver gang.
 */
export function fordelBalansert(spillere: SpillerStyrke[], antall: number, tilfeldig = Math.random): string[][] {
  // De første `ekstra` klanene får én spiller mer enn de andre
  const grunn = Math.floor(spillere.length / antall)
  const ekstra = spillere.length % antall
  const plasser = Array.from({ length: antall }, (_, i) => grunn + (i < ekstra ? 1 : 0))
  // Størrelsene ligger fast fra start, så faktorene gjør det også
  const faktor = storrelsesfaktorer(plasser)

  const klaner: SpillerStyrke[][] = Array.from({ length: antall }, () => [])
  const sum = new Array<number>(antall).fill(0)
  const justert = (i: number) => sum[i] * faktor[i]

  const sortert = stokk(spillere, tilfeldig)
    .map((spiller) => ({ spiller, nokkel: spiller.styrke * (0.9 + 0.2 * tilfeldig()) }))
    .sort((a, b) => b.nokkel - a.nokkel)
    .map(({ spiller }) => spiller)

  for (const spiller of sortert) {
    let valgt = -1
    for (const i of stokk([...plasser.keys()], tilfeldig)) {
      if (klaner[i].length < plasser[i] && (valgt === -1 || justert(i) < justert(valgt))) valgt = i
    }
    klaner[valgt].push(spiller)
    sum[valgt] += spiller.styrke
  }

  // Et bytte som gjør forskjellen i justert styrke mellom to klaner mindre, endrer ikke størrelsene og gjør
  // fordelingen jevnere. Hvert slikt bytte minsker summen av faktor × samlet styrke² over klanene, så løkka stopper.
  let byttet = true
  while (byttet) {
    byttet = false
    for (let a = 0; a < antall; a++) {
      for (let b = a + 1; b < antall; b++) {
        for (let x = 0; x < klaner[a].length; x++) {
          for (let y = 0; y < klaner[b].length; y++) {
            const flytt = klaner[a][x].styrke - klaner[b][y].styrke
            const forskjell = justert(a) - justert(b)
            const etter = forskjell - flytt * (faktor[a] + faktor[b])
            if (Math.abs(etter) < Math.abs(forskjell) - 1e-9) {
              ;[klaner[a][x], klaner[b][y]] = [klaner[b][y], klaner[a][x]]
              sum[a] -= flytt
              sum[b] += flytt
              byttet = true
            }
          }
        }
      }
    }
  }

  // Ellers får de første klannavnene alltid de største klanene
  return stokk(klaner, tilfeldig).map((klan) => klan.map((spiller) => spiller.id))
}
