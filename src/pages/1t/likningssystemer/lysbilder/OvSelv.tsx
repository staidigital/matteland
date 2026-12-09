import React from 'react';
import { dec, near } from '../../../../presentasjon/matte';
import { OvSelvRamme, type Ovelse } from '../../../../presentasjon/ovelser';
import { ri, riUtenNull } from '../../bokstavuttrykk/oppgaver';
import { Addisjon, SysABC, Uttr, XY, lcm, los } from '../felles';

type Niva = 'innsetting' | 'addisjon' | 'antall';

const NIVAER: [Niva, string][] = [
  ['innsetting', 'Innsettingsmetoden'],
  ['addisjon', 'Addisjonsmetoden'],
  ['antall', 'Hvor mange løsninger?'],
];

const velg = <T,>(arr: T[]) => arr[ri(0, arr.length - 1)];
const X = () => <i className="v">x</i>;
const Y = () => <i className="v">y</i>;
const d = (n: number) => dec(n, 3);
/** Tall foran en parentes: 3(…), −(…), (…) */
const Foran = ({ k }: { k: number }) => <>{k === 1 ? '' : k === -1 ? '−' : d(k)}</>;
const par = (n: number) => (n < 0 ? `(${d(n)})` : d(n));

type Rad = [number, number, number];

const felt = [
  { navn: 'x', foran: <><X /> =</> },
  { navn: 'y', foran: <>&nbsp;<Y /> =</> },
];

function vurderXY(x0: number, y0: number) {
  return ({ tall: [x, y] }: { tall: number[] }) => {
    if (near(x, x0) && near(y, y0)) return null;
    if (near(x, y0) && near(y, x0)) return 'Du har byttet om x og y.';
    if (near(x, x0)) return 'x er riktig. Finn y ved å sette x inn i en av likningene.';
    if (near(y, y0)) return 'y er riktig. Finn x ved å sette y inn i en av likningene.';
    return 'Sett svaret ditt inn i begge likningene og sjekk om de stemmer.';
  };
}

function lagInnsetting(): Ovelse {
  const x0 = ri(-6, 6);
  const y0 = ri(-6, 6);
  const xAlene = Math.random() < 0.5;
  const k1 = riUtenNull(-4, 4);
  const r1: Rad = xAlene ? [1, k1, 0] : [k1, 1, 0];
  r1[2] = r1[0] * x0 + r1[1] * y0;
  let r2: Rad;
  do r2 = [riUtenNull(-5, 5), riUtenNull(-5, 5), 0];
  while (r1[0] * r2[1] - r1[1] * r2[0] === 0);
  r2[2] = r2[0] * x0 + r2[1] * y0;
  const [a2, b2, c2] = r2;
  const c1 = r1[2];

  // Variabelen som står alene (v) og den andre (u): v = c1 − k1·u
  const v = xAlene ? 'x' : 'y';
  const u = xAlene ? 'y' : 'x';
  const kv = xAlene ? a2 : b2; // tallet foran v i likning 2
  const ku = xAlene ? b2 : a2; // tallet foran u i likning 2
  const u0 = xAlene ? y0 : x0;
  const v0 = xAlene ? x0 : y0;
  const uttrV = <Uttr ledd={[{ k: c1, v: '' }, { k: -k1, v: u }]} />;
  const innsatt = (
    <>
      {xAlene ? (
        <>
          <Foran k={kv} />({uttrV})<span className="op">{ku < 0 ? '−' : '+'}</span>
          <Uttr ledd={[{ k: Math.abs(ku), v: u }]} />
        </>
      ) : (
        <>
          <Uttr ledd={[{ k: ku, v: u }]} />
          <span className="op">{kv < 0 ? '−' : '+'}</span>
          <Foran k={Math.abs(kv)} />({uttrV})
        </>
      )}{' '}
      = {d(c2)}
    </>
  );
  return {
    oppgave: <SysABC r={[r1, r2]} />,
    instruks: 'Løs likningssystemet med innsettingsmetoden.',
    felt,
    vurder: vurderXY(x0, y0),
    losning: (
      <>
        <span className="mline">
          <i className="v">{v}</i> = {uttrV}
        </span>
        <span className="mline">{innsatt}</span>
        <span className="mline">
          <Uttr ledd={[{ k: ku - kv * k1, v: u }]} /> = {d(c2 - kv * c1)}
          {ku - kv * k1 !== 1 && (
            <>
              {' '}
              &nbsp;⇒&nbsp; <i className="v">{u}</i> = {d(u0)}
            </>
          )}
        </span>
        <span className="mline">
          <i className="v">{v}</i> = {d(c1)} {k1 < 0 ? '+' : '−'} {Math.abs(k1) === 1 ? '' : `${d(Math.abs(k1))} · `}
          {par(u0)} = {d(v0)}
        </span>
        <span className="mline pen">
          <X /> = {d(x0)} og <Y /> = {d(y0)}
        </span>
      </>
    ),
    side: (
      <p className="muted small">
        Én variabel står uten tall foran seg. Få den alene, og sett uttrykket inn i den andre likningen.
      </p>
    ),
  };
}

function lagAddisjon(): Ovelse {
  const x0 = ri(-5, 5);
  const y0 = ri(-5, 5);
  const k = () => velg([2, 3, 4, 5, -2, -3, -4, -5]);
  let r1: Rad;
  let r2: Rad;
  do {
    r1 = [k(), k(), 0];
    r2 = [k(), k(), 0];
  } while (r1[0] * r2[1] - r1[1] * r2[0] === 0 || Math.abs(r1[1]) === Math.abs(r2[1]) && Math.abs(r1[0]) === Math.abs(r2[0]));
  r1[2] = r1[0] * x0 + r1[1] * y0;
  r2[2] = r2[0] * x0 + r2[1] * y0;
  const L = lcm(r1[1], r2[1]);
  const m1 = L / r1[1];
  const m2 = -L / r2[1];
  const g1 = r1.map((t) => t * m1) as Rad;
  const g2 = r2.map((t) => t * m2) as Rad;
  const sx = g1[0] + g2[0];
  const sc = g1[2] + g2[2];
  return {
    oppgave: <SysABC r={[r1, r2]} />,
    instruks: 'Løs likningssystemet med addisjonsmetoden.',
    felt,
    vurder: vurderXY(x0, y0),
    losning: (
      <>
        <span className="mline small">
          Gang første likning med {d(m1)} og andre med {d(m2)}, så y-leddene blir motsatte:
        </span>
        <Addisjon rader={[g1, g2]} />
        <span className="mline">
          <Uttr ledd={[{ k: sx, v: 'x' }]} /> = {d(sc)} &nbsp;⇒&nbsp; <X /> = {d(x0)}
        </span>
        <span className="mline">
          {d(r1[0])} · {par(x0)} <span className="op">{r1[1] < 0 ? '−' : '+'}</span>
          <Uttr ledd={[{ k: Math.abs(r1[1]), v: 'y' }]} /> = {d(r1[2])} &nbsp;⇒&nbsp; <Y /> = {d(y0)}
        </span>
        <span className="mline pen">
          <X /> = {d(x0)} og <Y /> = {d(y0)}
        </span>
      </>
    ),
    side: (
      <p className="muted small">
        Gang likningene slik at x eller y får motsatte tall foran seg. Legg sammen, så forsvinner den.
      </p>
    ),
  };
}

function lagAntall(): Ovelse {
  const type = velg(['en', 'ingen', 'uendelig'] as const);
  const r1: Rad = [riUtenNull(-4, 4), riUtenNull(-4, 4), ri(-8, 8)];
  const m = velg([2, 3, -2, -3]);
  let r2: Rad;
  if (type === 'uendelig') r2 = [m * r1[0], m * r1[1], m * r1[2]];
  else if (type === 'ingen') r2 = [m * r1[0], m * r1[1], m * r1[2] + riUtenNull(-5, 5)];
  else
    do r2 = [riUtenNull(-5, 5), riUtenNull(-5, 5), ri(-10, 10)];
    while (r1[0] * r2[1] - r1[1] * r2[0] === 0);
  const svar = type === 'en' ? 0 : type === 'ingen' ? 1 : 2;
  const l = los(...r1, ...r2);
  return {
    oppgave: <SysABC r={[r1, r2]} />,
    instruks: 'Hvor mange løsninger har likningssystemet?',
    felt: [],
    valg: ['Én løsning', 'Ingen løsning', 'Uendelig mange'],
    vurder: ({ valg }) => {
      if (valg === svar) return null;
      if (type === 'en') return 'Er venstresiden i den andre likningen et tall ganger den første? Hvis ikke, krysser linjene.';
      return 'Prøv å gange den første likningen med et tall og sammenlign med den andre. Hva skjer med høyresiden?';
    },
    losning:
      type === 'en' ? (
        <>
          <span className="mline">Venstresidene er ikke et tall ganger hverandre, så linjene har ulikt stigningstall.</span>
          <span className="mline pen">
            Én løsning: <X /> = {l && dec(l.x, 2)}, <Y /> = {l && dec(l.y, 2)}
          </span>
        </>
      ) : (
        <>
          <span className="mline">
            Gang første likning med {d(m)}:{' '}
            <span className="nw">
              <XY a={m * r1[0]} b={m * r1[1]} /> = {d(m * r1[2])}
            </span>
          </span>
          <span className="mline">
            Venstresiden blir lik den andre likningen.{' '}
            {type === 'ingen'
              ? `Høyresidene er ulike (${d(m * r1[2])} og ${d(r2[2])}), så det blir 0\u00a0=\u00a0${d(r2[2] - m * r1[2])}.`
              : 'Høyresidene er også like, så det blir 0 = 0.'}
          </span>
          <span className="mline pen">
            {type === 'ingen' ? 'Ingen løsning: parallelle linjer.' : 'Uendelig mange løsninger: samme linje.'}
          </span>
        </>
      ),
    side: (
      <p className="muted small">
        Én løsning: linjene krysser. Ingen: parallelle linjer. Uendelig mange: samme linje.
      </p>
    ),
  };
}

const lag = (n: Niva): Ovelse => (n === 'innsetting' ? lagInnsetting() : n === 'addisjon' ? lagAddisjon() : lagAntall());

export const OvSelv: React.FC = () => <OvSelvRamme tittel="Likningssystemer" nivaer={NIVAER} lag={lag} />;
