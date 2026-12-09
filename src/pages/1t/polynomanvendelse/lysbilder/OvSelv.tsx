import React from 'react';
import { Frac, X, minus, near } from '../../../../presentasjon/matte';
import { OvSelvRamme, type Ovelse } from '../../../../presentasjon/ovelser';
import { ri, riUtenNull } from '../../bokstavuttrykk/oppgaver';
import { Innsatt, LangDivisjon, P, Par, type Pol, divider, gange, lin } from '../../polynomdivisjon/felles';

type Niva = 'likning' | 'forkort';

const NIVAER: [Niva, string][] = [
  ['likning', 'Løs likningen'],
  ['forkort', 'Forkort'],
];

const velg = <T,>(arr: T[]) => arr[ri(0, arr.length - 1)];

/** Tre ulike heltallige løsninger. Den første er lett å finne ved prøving. */
function lagLikning(): Ovelse {
  let r: number[];
  do r = [velg([1, -1, 2, -2, 3, -3]), riUtenNull(-5, 5), riUtenNull(-5, 5)];
  while (new Set(r).size < 3);
  const p = gange(gange(lin(r[0]), lin(r[1])), lin(r[2]));
  // Halvparten av gangene står ledd på begge sider
  const toSider = Math.random() < 0.5 && (p[2] !== 0 || p[3] !== 0);
  const venstre = toSider ? [p[0], p[1], 0, 0] : p;
  const hoyre = toSider ? [-p[2], -p[3]] : [0];
  const q = divider(p, lin(r[0])).q;
  const sortert = [...r].sort((a, b) => a - b);
  return {
    oppgave: (
      <>
        <P p={venstre} /> = <P p={hoyre} />
      </>
    ),
    instruks: 'Løs likningen. Skriv de tre løsningene i hvilken som helst rekkefølge.',
    felt: [
      { navn: 'Løsning 1', foran: <><X /> =</> },
      { navn: 'Løsning 2', foran: <>&nbsp;<X /> =</> },
      { navn: 'Løsning 3', foran: <>&nbsp;<X /> =</> },
    ],
    vurder: ({ tall }) => {
      const svar = [...tall].sort((a, b) => a - b);
      if (svar.every((v, i) => near(v, sortert[i]))) return null;
      const riktige = tall.filter((v) => r.some((x) => near(x, v))).length;
      if (tall.some((v) => r.some((x) => near(-x, v)) && !r.some((x) => near(x, v))))
        return 'Sjekk fortegnet: (x − 2) = 0 gir x = 2, og (x + 2) = 0 gir x = −2.';
      if (riktige > 0) return `${riktige} av løsningene er riktige. Sett inn de andre i likningen og sjekk.`;
      return 'Samle alt på én side, finn én løsning ved prøving, og divider.';
    },
    losning: (
      <>
        <span className="mline">
          <P p={p} /> = 0
        </span>
        <span className="mline">
          P({minus(r[0])}) = <Innsatt p={p} a={r[0]} /> = 0
        </span>
        <LangDivisjon p={p} d={lin(r[0])} ramme={false} />
        <span className="mline">
          <P p={q} /> = <Par p={lin(r[1])} />
          <Par p={lin(r[2])} />
        </span>
        <span className="mline">
          <X /> = {sortert.map(minus).join(', ')}
        </span>
      </>
    ),
    side: (
      <p className="muted small">
        Prøv tall som går opp i konstantleddet. Når du har én løsning, divider og løs andregradslikningen.
      </p>
    ),
  };
}

function lagForkort(): Ovelse {
  let a: number;
  let q: Pol;
  let p: Pol;
  do {
    a = riUtenNull(-4, 4);
    q = [ri(1, 2), riUtenNull(-5, 5), riUtenNull(-6, 6)];
    p = gange(q, lin(a));
  } while (p.some((k) => k === 0) || p.some((k) => Math.abs(k) > 40));
  return {
    oppgave: <Frac n={<P p={p} />} d={<P p={lin(a)} />} />,
    instruks: 'Forkort uttrykket. Skriv inn svaret.',
    felt: [
      { navn: 'Kvotient: tallet foran x²', bak: <><X /><sup>2</sup> +</> },
      { navn: 'Kvotient: tallet foran x', bak: <><X /> +</> },
      { navn: 'Kvotient: konstantleddet' },
    ],
    vurder: ({ tall }) => {
      if (q.every((k, i) => near(k, tall[i]))) return null;
      if (!near(tall[0], q[0])) return 'Første ledd: del første ledd i telleren på x.';
      if (divider(p, lin(-a)).q.every((k, i) => near(k, tall[i])))
        return 'Pass på fortegnene når du trekker fra. Minus foran parentesen snur alle fortegnene.';
      return 'Ett av leddene er feil. Kontroll: svaret ganget med nevneren skal gi telleren.';
    },
    losning: (
      <>
        <span className="mline">
          Nevneren er 0 for <X /> = {minus(a)}, og P({minus(a)}) = 0.
        </span>
        <LangDivisjon p={p} d={lin(a)} ramme={false} />
        <span className="mline">
          Svar: <P p={q} />, &nbsp;<X /> ≠ {minus(a)}
        </span>
      </>
    ),
    side: (
      <p className="muted small">
        Divider telleren på nevneren. Skriv negative tall med minus, for eksempel −3.
      </p>
    ),
  };
}

const lag = (n: Niva): Ovelse => (n === 'likning' ? lagLikning() : lagForkort());

export const OvSelv: React.FC = () => <OvSelvRamme tittel="Likninger og forkorting" nivaer={NIVAER} lag={lag} />;
