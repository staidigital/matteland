// Fordeler spillere på klaner. Ren logikk uten database, så den kan testes for seg.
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
 * Lager klaner med omtrent lik samlet styrke. Den sterkeste spilleren som er igjen, går til klanen med lavest samlet
 * styrke som har plass. Deretter byttes spillere mellom klaner så lenge det gjør to klaner jevnere.
 * Styrken får litt støy før sorteringen, så spillere med nesten lik styrke ikke havner sammen hver gang.
 */
export function fordelBalansert(spillere: SpillerStyrke[], antall: number, tilfeldig = Math.random): string[][] {
  // De første `ekstra` klanene får én spiller mer enn de andre
  const grunn = Math.floor(spillere.length / antall)
  const ekstra = spillere.length % antall
  const plasser = Array.from({ length: antall }, (_, i) => grunn + (i < ekstra ? 1 : 0))

  const klaner: SpillerStyrke[][] = Array.from({ length: antall }, () => [])
  const sum = new Array<number>(antall).fill(0)

  const sortert = stokk(spillere, tilfeldig)
    .map((spiller) => ({ spiller, nokkel: spiller.styrke * (0.9 + 0.2 * tilfeldig()) }))
    .sort((a, b) => b.nokkel - a.nokkel)
    .map(({ spiller }) => spiller)

  for (const spiller of sortert) {
    let valgt = -1
    for (const i of stokk([...plasser.keys()], tilfeldig)) {
      if (klaner[i].length < plasser[i] && (valgt === -1 || sum[i] < sum[valgt])) valgt = i
    }
    klaner[valgt].push(spiller)
    sum[valgt] += spiller.styrke
  }

  // Et bytte som gjør forskjellen mellom to klaner mindre, endrer ikke størrelsene og gjør fordelingen jevnere.
  // Hvert bytte minsker summen av kvadratene av klanstyrkene, så løkka stopper.
  let byttet = true
  while (byttet) {
    byttet = false
    for (let a = 0; a < antall; a++) {
      for (let b = a + 1; b < antall; b++) {
        for (let x = 0; x < klaner[a].length; x++) {
          for (let y = 0; y < klaner[b].length; y++) {
            const flytt = klaner[a][x].styrke - klaner[b][y].styrke
            const forskjell = sum[a] - sum[b]
            if (Math.abs(forskjell - 2 * flytt) < Math.abs(forskjell) - 1e-9) {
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
