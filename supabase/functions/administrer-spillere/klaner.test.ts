// Tester for klanfordelingen. Kjøres med `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fordelBalansert, fordelTilfeldig, storrelsesfaktorer, type SpillerStyrke } from './klaner.ts'

/** Forutsigbar «tilfeldighet», så testene gir samme resultat hver gang. */
function frø(start: number) {
  let t = start >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let x = Math.imul(t ^ (t >>> 15), 1 | t)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

function lagSpillere(antall: number, tilfeldig: () => number): SpillerStyrke[] {
  return Array.from({ length: antall }, (_, i) => ({ id: `s${i}`, styrke: Math.round((0.5 + 4 * tilfeldig()) * 10) / 10 }))
}

/** Samlet styrke, størrelse og justert styrke (samlet × faktor) per klan. */
function oppsummer(klaner: string[][], spillere: SpillerStyrke[]) {
  const styrke = new Map(spillere.map((s) => [s.id, s.styrke]))
  const faktorer = storrelsesfaktorer(klaner.map((k) => k.length))
  return klaner.map((klan, i) => {
    const sum = klan.reduce((total, id) => total + styrke.get(id)!, 0)
    return { storrelse: klan.length, sum, justert: sum * faktorer[i] }
  })
}

function sjekkFordeling(klaner: string[][], spillere: SpillerStyrke[] | string[], antall: number) {
  const ider = spillere.map((s) => (typeof s === 'string' ? s : s.id))
  assert.equal(klaner.length, antall)
  assert.deepEqual(klaner.flat().sort(), [...ider].sort(), 'alle spillerne er med nøyaktig én gang')
  const storrelser = klaner.map((k) => k.length)
  assert.ok(Math.max(...storrelser) - Math.min(...storrelser) <= 1, 'klanstørrelsene varierer med høyst én')
}

test('størrelsesfaktoren er største klan delt på denne klanen', () => {
  assert.deepEqual(storrelsesfaktorer([4, 4, 3]), [1, 1, 4 / 3])
  assert.deepEqual(storrelsesfaktorer([3, 2, 3]), [1, 1.5, 1])
  assert.deepEqual(storrelsesfaktorer([4, 4]), [1, 1])
  assert.deepEqual(storrelsesfaktorer([1]), [1])
})

test('tilfeldig fordeling gir alle en klan og jevne størrelser', () => {
  const spillere = Array.from({ length: 25 }, (_, i) => `s${i}`)
  sjekkFordeling(fordelTilfeldig(spillere, 7, frø(1)), spillere, 7)
})

test('balansert fordeling gir alle en klan og jevne størrelser', () => {
  for (const [antallSpillere, antallKlaner] of [[25, 7], [8, 2], [7, 2], [5, 5], [1, 1], [13, 4]]) {
    const spillere = lagSpillere(antallSpillere, frø(antallSpillere))
    sjekkFordeling(fordelBalansert(spillere, antallKlaner, frø(antallKlaner)), spillere, antallKlaner)
  }
})

test('like sterke spillere gir lik justert styrke, også når klanene er ulikt store', () => {
  const spillere = Array.from({ length: 7 }, (_, i) => ({ id: `s${i}`, styrke: 2 }))
  const klaner = oppsummer(fordelBalansert(spillere, 2, frø(3)), spillere)
  assert.deepEqual(klaner.map((k) => k.storrelse).sort(), [3, 4])
  for (const klan of klaner) assert.ok(Math.abs(klan.justert - 8) < 1e-9)
})

test('balanserer på justert styrke, så de små klanene ikke blir kompensert to ganger', () => {
  for (let forsok = 1; forsok <= 20; forsok++) {
    const spillere = lagSpillere(25, frø(100 + forsok))
    const klaner = oppsummer(fordelBalansert(spillere, 7, frø(200 + forsok)), spillere)
    const justert = klaner.map((k) => k.justert)
    assert.ok(Math.max(...justert) / Math.min(...justert) < 1.06, `justert styrke er jevn (forsøk ${forsok}): ${justert}`)

    // Med bonusen trenger en klan på 3 bare omtrent 3/4 av styrken til en klan på 4
    const snitt = (liste: number[]) => liste.reduce((a, b) => a + b, 0) / liste.length
    const sma = snitt(klaner.filter((k) => k.storrelse === 3).map((k) => k.sum))
    const store = snitt(klaner.filter((k) => k.storrelse === 4).map((k) => k.sum))
    assert.ok(Math.abs(sma / store - 3 / 4) < 0.05, `små klaner har omtrent 3/4 av styrken (forsøk ${forsok}): ${sma / store}`)
  }
})

test('like store klaner balanseres som før', () => {
  const spillere = lagSpillere(16, frø(7))
  const klaner = oppsummer(fordelBalansert(spillere, 4, frø(8)), spillere)
  const summer = klaner.map((k) => k.sum)
  assert.ok(Math.max(...summer) - Math.min(...summer) < 0.5, `samlet styrke er jevn: ${summer}`)
})

test('spillere uten styrke (0) blir også fordelt', () => {
  const spillere = Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, styrke: 0 }))
  sjekkFordeling(fordelBalansert(spillere, 4, frø(9)), spillere, 4)
})
