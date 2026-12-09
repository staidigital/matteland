import React from 'react';
import { Frac, near } from '../../../../presentasjon/matte';
import { OvSelvRamme, type Ovelse } from '../../../../presentasjon/ovelser';
import { ri, riUtenNull } from '../../bokstavuttrykk/oppgaver';
import { Uttr } from '../../likningssystemer/felles';
import { Fortegnsskjema, intervall, lin, tall } from '../felles';

type Niva = 'forste' | 'andre' | 'rasjonal';
type Op = '<' | '≤' | '>' | '≥';

const NIVAER: [Niva, string][] = [
  ['forste', 'Første grad'],
  ['andre', 'Andre grad'],
  ['rasjonal', 'Rasjonal'],
];

const velg = <T,>(arr: T[]) => arr[ri(0, arr.length - 1)];
const X = () => <i className="v">x</i>;
const snu = (op: Op): Op => ({ '<': '>', '≤': '≥', '>': '<', '≥': '≤' })[op] as Op;
const med = (op: Op) => op === '≤' || op === '≥';
const OPS: Op[] = ['<', '≤', '>', '≥'];

/** Stokker svaralternativene og returnerer dem sammen med indeksen til det riktige */
function stokk(riktig: string, gale: string[]) {
  const alle = [riktig, ...gale];
  for (let i = alle.length - 1; i > 0; i--) {
    const j = ri(0, i);
    [alle[i], alle[j]] = [alle[j], alle[i]];
  }
  return { valg: alle, svar: alle.indexOf(riktig) };
}

function lagForste(): Ovelse {
  let a: number;
  let c: number;
  do {
    a = riUtenNull(-5, 5);
    c = ri(-4, 4);
  } while (a === c);
  const r = ri(-6, 6);
  const b = ri(-9, 9);
  const d = b + (a - c) * r;
  const op = velg(OPS);
  const k = a - c;
  const svarOp = k < 0 ? snu(op) : op;
  return {
    oppgave: (
      <>
        <Uttr ledd={[{ k: a, v: 'x' }, { k: b, v: '' }]} /> {op} <Uttr ledd={[{ k: c, v: 'x' }, { k: d, v: '' }]} />
      </>
    ),
    instruks: 'Løs ulikheten. Velg tegn og skriv grensen.',
    valg: [`x <`, `x ≤`, `x >`, `x ≥`],
    felt: [{ navn: 'Grensen' }],
    vurder: ({ tall: [v], valg }) => {
      if (!near(v, r)) return 'Grensen er feil. Den er der venstre og høyre side er like store.';
      const valgt = OPS[valg ?? 0];
      if (valgt === svarOp) return null;
      if (valgt === snu(svarOp)) return k < 0 ? 'Du delte på et negativt tall. Da må tegnet snu.' : 'Tegnet skal ikke snu her: du delte på et positivt tall.';
      return 'Er grensen med? ≤ og ≥ betyr at den er med, < og > betyr at den ikke er det.';
    },
    losning: (
      <>
        <span className="mline">
          <Uttr ledd={[{ k, v: 'x' }]} /> {op} {tall(d - b)}
        </span>
        <span className="mline">
          <X /> {svarOp} {tall(r)}
          {k < 0 && <span className="small muted"> &nbsp;(delte på {tall(k)}, tegnet snur)</span>}
        </span>
      </>
    ),
    side: <p className="muted small">Samle x-leddene på én side. Deler du på et negativt tall, snur tegnet.</p>,
  };
}

function lagAndre(): Ovelse {
  let r1: number;
  let r2: number;
  do {
    r1 = ri(-5, 5);
    r2 = ri(-5, 5);
  } while (r1 >= r2);
  const b = -(r1 + r2);
  const c = r1 * r2;
  const op = velg(OPS);
  const flytt = c !== 0 && Math.random() < 0.5;
  const negativ = op === '<' || op === '≤';
  const m = med(op);
  const inne = intervall(r1, r2, m, m);
  const ute = `${intervall(-Infinity, r1, false, m)} ∪ ${intervall(r2, Infinity, m, false)}`;
  const inneFeil = intervall(r1, r2, !m, !m);
  const uteFeil = `${intervall(-Infinity, r1, false, !m)} ∪ ${intervall(r2, Infinity, !m, false)}`;
  const riktig = negativ ? inne : ute;
  const { valg, svar } = stokk(riktig, negativ ? [ute, inneFeil, uteFeil] : [inne, uteFeil, inneFeil]);
  const faktor = (r: number) => (r === 0 ? <X /> : <>(<Uttr ledd={[{ k: 1, v: 'x' }, { k: -r, v: '' }]} />)</>);
  const navn1 = faktor(r1);
  const navn2 = faktor(r2);
  return {
    oppgave: flytt ? (
      <>
        <Uttr ledd={[{ k: 1, v: 'x²' }, { k: b, v: 'x' }]} /> {op} {tall(-c)}
      </>
    ) : (
      <>
        <Uttr ledd={[{ k: 1, v: 'x²' }, { k: b, v: 'x' }, { k: c, v: '' }]} /> {op} 0
      </>
    ),
    instruks: 'Løs ulikheten. Velg riktig løsning.',
    felt: [],
    valg,
    vurder: ({ valg: v }) => {
      if (v === svar) return null;
      const valgt = valg[v ?? 0];
      if (valgt === inneFeil || valgt === uteFeil)
        return m ? 'Med ≤ og ≥ er nullpunktene med i løsningen.' : 'Med < og > er nullpunktene ikke med i løsningen.';
      return negativ ? 'Du skal ha negativt produkt: der produktlinja er stiplet.' : 'Du skal ha positivt produkt: der produktlinja er heltrukket.';
    },
    losning: (
      <>
        <span className="mline">
          {navn1}
          {navn2} {op} 0
        </span>
        <Fortegnsskjema
          faktorer={[lin(1, -r1, navn1), lin(1, -r2, navn2)]}
          resultat="produkt"
          marker={(v) => (negativ ? v < 0 : v > 0) || (m && v === 0)}
          title="Fortegnsskjema"
        />
        <span className="mline pen">
          <X /> ∈ {riktig}
        </span>
      </>
    ),
    side: <p className="muted small">0 på én side, faktoriser, lag fortegnslinjer og les av.</p>,
  };
}

function lagRasjonal(): Ovelse {
  let p: number;
  let q: number;
  do {
    p = ri(-5, 5);
    q = riUtenNull(-5, 5);
  } while (-p === q);
  const z = -p;
  const op = velg(OPS);
  const m = med(op);
  const negativ = op === '<' || op === '≤';
  const L = Math.min(z, q);
  const R = Math.max(z, q);
  const lMed = (x: number, ok: boolean) => (x === z ? m : ok);
  const inne = intervall(L, R, lMed(L, false), lMed(R, false));
  const ute = `${intervall(-Infinity, L, false, lMed(L, false))} ∪ ${intervall(R, Infinity, lMed(R, false), false)}`;
  const inneBrudd = intervall(L, R, lMed(L, true), lMed(R, true));
  const uteBrudd = `${intervall(-Infinity, L, false, lMed(L, true))} ∪ ${intervall(R, Infinity, lMed(R, true), false)}`;
  const riktig = negativ ? inne : ute;
  const gale = [negativ ? ute : inne, negativ ? inneBrudd : uteBrudd, negativ ? uteBrudd : inneBrudd].filter(
    (g, i, a) => g !== riktig && a.indexOf(g) === i,
  );
  const { valg, svar } = stokk(riktig, gale);
  const teller = <Uttr ledd={[{ k: 1, v: 'x' }, { k: p, v: '' }]} />;
  const nevner = <Uttr ledd={[{ k: 1, v: 'x' }, { k: -q, v: '' }]} />;
  return {
    oppgave: (
      <>
        <Frac n={teller} d={nevner} /> {op} 0
      </>
    ),
    instruks: 'Løs ulikheten. Velg riktig løsning.',
    felt: [],
    valg,
    vurder: ({ valg: v }) => {
      if (v === svar) return null;
      const valgt = valg[v ?? 0];
      if (valgt === inneBrudd || valgt === uteBrudd) return `Bruddpunktet x = ${tall(q)} er aldri med: der er nevneren 0.`;
      return 'Lag fortegnslinjer for teller og nevner, og se hvor brøken har riktig fortegn.';
    },
    losning: (
      <>
        <Fortegnsskjema
          faktorer={[lin(1, p, teller), lin(1, -q, nevner, true)]}
          resultat="brøken"
          marker={(v) => (negativ ? v < 0 : v > 0) || (m && v === 0)}
          title="Fortegnsskjema"
        />
        <span className="mline pen">
          <X /> ∈ {riktig}
        </span>
      </>
    ),
    side: <p className="muted small">Telleren gir nullpunkt, nevneren gir bruddpunkt. Bruddpunktet er aldri med.</p>,
  };
}

const lag = (n: Niva): Ovelse => (n === 'forste' ? lagForste() : n === 'andre' ? lagAndre() : lagRasjonal());

export const OvSelv: React.FC = () => <OvSelvRamme tittel="Ulikheter" nivaer={NIVAER} lag={lag} />;
