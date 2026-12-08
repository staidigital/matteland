import React from 'react';
import { X, minus, near } from '../../../../presentasjon/matte';
import { OvSelvRamme, type Ovelse } from '../../../../presentasjon/ovelser';
import { ri, riUtenNull } from '../../bokstavuttrykk/oppgaver';
import { Div, Innsatt, LangDivisjon, P, type Pol, Svar, divider, gange, lin, verdi } from '../felles';

type Niva = 'opp' | 'rest' | 'tredje' | 'setning';

const NIVAER: [Niva, string][] = [
  ['opp', 'Går opp'],
  ['rest', 'Med rest'],
  ['tredje', 'Tredjegrad'],
  ['setning', 'Nullpunktsetningen'],
];

/** Dividend = kvotient · (x − a) + rest, uten nulledd i dividenden */
function lagDivisjon(grad: 2 | 3, medRest: boolean): { p: Pol; a: number } {
  for (;;) {
    const a = riUtenNull(-5, 5);
    const q = grad === 2 ? [ri(1, 2), riUtenNull(-6, 6)] : [ri(1, 2), riUtenNull(-5, 5), riUtenNull(-5, 5)];
    const r = medRest ? riUtenNull(-6, 6) : 0;
    const p = gange(q, lin(a));
    p[p.length - 1] += r;
    if (p.every((k) => k !== 0) && p.every((k) => Math.abs(k) <= 40)) return { p, a };
  }
}

const Side: React.FC = () => (
  <p className="muted small">
    Del, gang, trekk fra. Skriv negative tall med minus, for eksempel −3. Bruk 0 hvis et ledd mangler.
  </p>
);

/** Felles vurdering av kvotient og rest */
function vurderDivisjon(p: Pol, a: number, svar: number[], medRest: boolean): string | null {
  const { q, r } = divider(p, lin(a));
  const qSvar = svar.slice(0, q.length);
  const rSvar = medRest ? svar[q.length] : 0;
  const qOk = q.every((k, i) => near(k, qSvar[i]));
  if (qOk && near(rSvar, r[0])) return null;
  if (!near(qSvar[0], q[0])) return 'Første ledd i kvotienten: del første ledd i dividenden på x.';
  const feilFortegn = divider(p, lin(-a));
  if (feilFortegn.q.every((k, i) => near(k, qSvar[i])))
    return 'Pass på fortegnene når du trekker fra. Minus foran parentesen snur fortegnet på alle leddene.';
  if (qOk) return `Kvotienten er riktig. Sjekk resten: den skal være lik P(${minus(a)}).`;
  return 'Ett av leddene i kvotienten er feil. Gå gjennom trekk-fra-stegene en gang til.';
}

function lagAndregrad(medRest: boolean): Ovelse {
  const { p, a } = lagDivisjon(2, medRest);
  const d = lin(a);
  return {
    oppgave: <Div p={p} d={d} />,
    instruks: medRest ? 'Utfør divisjonen. Skriv inn kvotienten og resten.' : 'Utfør divisjonen og skriv inn kvotienten. Den går opp.',
    felt: [
      { navn: 'Kvotient: tallet foran x', bak: <><X /> +</> },
      { navn: 'Kvotient: konstantleddet' },
      ...(medRest ? [{ navn: 'Resten', foran: <>&nbsp; Rest:</> }] : []),
    ],
    vurder: ({ tall }) => vurderDivisjon(p, a, tall, medRest),
    losning: (
      <>
        <LangDivisjon p={p} d={d} ramme={false} />
        <span className="mline">
          Svar: <Svar p={p} d={d} />
        </span>
      </>
    ),
    side: <Side />,
  };
}

function lagTredje(): Ovelse {
  const medRest = Math.random() < 0.5;
  const { p, a } = lagDivisjon(3, medRest);
  const d = lin(a);
  return {
    oppgave: <Div p={p} d={d} />,
    instruks: 'Utfør divisjonen. Skriv inn kvotienten og resten (0 hvis den går opp).',
    felt: [
      { navn: 'Kvotient: tallet foran x²', bak: <><X /><sup>2</sup> +</> },
      { navn: 'Kvotient: tallet foran x', bak: <><X /> +</> },
      { navn: 'Kvotient: konstantleddet' },
      { navn: 'Resten', foran: <>&nbsp; Rest:</> },
    ],
    vurder: ({ tall }) => vurderDivisjon(p, a, tall, true),
    losning: (
      <>
        <LangDivisjon p={p} d={d} ramme={false} />
        <span className="mline">
          Svar: <Svar p={p} d={d} />
        </span>
      </>
    ),
    side: <Side />,
  };
}

function lagSetning(): Ovelse {
  const { p, a } = lagDivisjon(3, Math.random() < 0.5);
  const pa = verdi(p, a);
  const opp = pa === 0;
  return {
    oppgave: (
      <>
        P(<X />) = <P p={p} />
      </>
    ),
    instruks: (
      <>
        Bruk nullpunktsetningen. Går divisjonen P(<X />) : <span className="nw">(<P p={lin(a)} />)</span> opp?
      </>
    ),
    felt: [{ navn: 'P(a)', foran: <>P({minus(a)}) =</> }],
    valg: ['Går opp', 'Går ikke opp'],
    vurder: ({ tall: [v], valg }) => {
      if (!near(v, pa)) {
        if (near(v, verdi(p, -a))) return 'Du har satt inn feil tall. Hvilket tall gjør divisoren lik null?';
        return 'Regn ut P(a) på nytt. Sett parentes rundt negative tall før du opphøyer.';
      }
      if ((valg === 0) !== opp) return 'P(a) er riktig. Divisjonen går opp bare når P(a) = 0.';
      return null;
    },
    losning: (
      <>
        <span className="mline">
          P({minus(a)}) = <Innsatt p={p} a={a} /> = {minus(pa)}
        </span>
        <span className="mline">
          {opp ? 'P(a) = 0, så divisjonen går opp.' : `P(a) ≠ 0, så divisjonen går ikke opp. Resten er ${minus(pa)}.`}
        </span>
      </>
    ),
    side: (
      <p className="muted small">
        Sett inn tallet som gjør divisoren lik null. Divisjonen går opp hvis svaret blir 0.
      </p>
    ),
  };
}

const lag = (n: Niva): Ovelse =>
  n === 'opp' ? lagAndregrad(false) : n === 'rest' ? lagAndregrad(true) : n === 'tredje' ? lagTredje() : lagSetning();

export const OvSelv: React.FC = () => <OvSelvRamme tittel="Polynomdivisjon" nivaer={NIVAER} lag={lag} />;
