import React from 'react';
import { Frac, Op, X, minus } from '../../../presentasjon/matte';
import './polynomdivisjon.css';

/** Koeffisienter med høyeste grad først: x³ − 7x − 2 er [1, 0, −7, −2] */
export type Pol = number[];

/* ---------- regning ---------- */

/** P(x) regnet ut med Horners metode */
export const verdi = (p: Pol, x: number) => p.reduce((s, k) => s * x + k, 0);

/** Polynomdivisjon p : d. Gir kvotienten og resten (resten har grad lavere enn d). */
export function divider(p: Pol, d: Pol): { q: Pol; r: Pol } {
  const N = p.length - 1;
  const M = d.length - 1;
  const r = [...p];
  const q: number[] = [];
  for (let k = 0; k <= N - M; k++) {
    const c = r[k] / d[0];
    q.push(c);
    for (let j = 0; j <= M; j++) r[k + j] -= c * d[j];
  }
  return { q, r: r.slice(N - M + 1) };
}

/** Ganger ut to polynomer */
export function gange(a: Pol, b: Pol): Pol {
  const res = new Array(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => (res[i + j] += x * y)));
  return res;
}

/** (x − a) som polynom */
export const lin = (a: number): Pol => [1, -a];

type Ledd = { k: number; g: number };

/** Ett trinn i divisjonen: kvotientleddet, det vi trekker fra, og raden vi får etterpå */
type Trinn = {
  /** Leddene vi ser på før vi deler (samme grad som divisoren pluss én) */
  vindu: Ledd[];
  kvot: Ledd;
  prod: Ledd[];
  diff: Ledd[];
  /** Leddet som hentes ned fra dividenden, hvis det finnes */
  hentet: Ledd | null;
};

/** Alle trinnene i en oppstilt polynomdivisjon */
export function trinn(p: Pol, d: Pol): Trinn[] {
  const N = p.length - 1;
  const M = d.length - 1;
  const r = [...p];
  const ut: Trinn[] = [];
  for (let k = 0; k <= N - M; k++) {
    const vindu = r.slice(k, k + M + 1).map((c, j) => ({ k: c, g: N - k - j }));
    const c = r[k] / d[0];
    const prod = d.map((x, j) => ({ k: c * x, g: N - k - j }));
    for (let j = 0; j <= M; j++) r[k + j] -= c * d[j];
    const diff = r.slice(k + 1, k + M + 1).map((x, j) => ({ k: x, g: N - k - 1 - j }));
    const hentet = k + M + 1 <= N ? { k: r[k + M + 1], g: N - k - M - 1 } : null;
    if (hentet) diff.push(hentet);
    ut.push({ vindu, kvot: { k: c, g: N - M - k }, prod, diff, hentet });
  }
  return ut;
}

/** Antall steg: tre per kvotientledd (del, gang, trekk fra) og ett for svaret */
export const antallSteg = (p: Pol, d: Pol) => 3 * (p.length - d.length + 1) + 1;

/* ---------- visning ---------- */

/** Ett ledd uten fortegn: 3x², x, 5, 0x² */
export const LeddAbs: React.FC<{ k: number; g: number }> = ({ k, g }) => {
  const a = Math.abs(k);
  return (
    <span className="nw">
      {a === 1 && g > 0 ? null : a}
      {g > 0 && <X />}
      {g > 1 && <sup>{g}</sup>}
    </span>
  );
};

/** Ett ledd med minus foran hvis det er negativt: −3x² */
export const L: React.FC<{ k: number; g: number }> = ({ k, g }) => (
  <span className="nw">
    {k < 0 && '−'}
    <LeddAbs k={k} g={g} />
  </span>
);

/** Ett ledd i parentes hvis det er negativt: (−3x²) */
export const LPar: React.FC<{ k: number; g: number }> = ({ k, g }) =>
  k < 0 ? (
    <span className="nw">
      (<L k={k} g={g} />)
    </span>
  ) : (
    <L k={k} g={g} />
  );

/** Leddene etter hverandre med riktige fortegn */
const Leddrekke: React.FC<{ ledd: Ledd[] }> = ({ ledd }) => (
  <span className="nw">
    {ledd.map((l, i) => (
      <React.Fragment key={i}>
        {i === 0 ? <L {...l} /> : <><Op>{l.k < 0 ? '−' : '+'}</Op><LeddAbs {...l} /></>}
      </React.Fragment>
    ))}
  </span>
);

/** Et polynom. `nuller` tar med ledd med koeffisient 0, som 0x². */
export const P: React.FC<{ p: Pol; nuller?: boolean }> = ({ p, nuller }) => {
  const n = p.length - 1;
  const ledd = p.map((k, i) => ({ k, g: n - i })).filter((l, i) => l.k !== 0 || (nuller && i > 0 && p[0] !== 0));
  if (!ledd.length) return <span>0</span>;
  return <Leddrekke ledd={ledd} />;
};

/** (x − 3) */
export const Par: React.FC<{ p: Pol }> = ({ p }) => (
  <span className="nw">
    (<P p={p} />)
  </span>
);

/** (x² + 3x − 7) : (x − 2) */
export const Div: React.FC<{ p: Pol; d: Pol }> = ({ p, d }) => (
  <span>
    <Par p={p} /> : <Par p={d} />
  </span>
);

/** Kvotient pluss rest delt på divisor: x + 5 + 3/(x − 2) */
export const Svar: React.FC<{ p: Pol; d: Pol }> = ({ p, d }) => {
  const { q, r } = divider(p, d);
  const rest = r.some((x) => x !== 0);
  const neg = r.find((x) => x !== 0)! < 0;
  return (
    <span className="nw">
      <P p={q} />
      {rest && (
        <>
          <Op>{neg ? '−' : '+'}</Op>
          <Frac n={<P p={neg ? r.map((x) => -x) : r} />} d={<P p={d} />} />
        </>
      )}
    </span>
  );
};

/** P(a) med tallet satt inn: 2³ − 2·2² − 5·2 + 6, og (−1)³ for negative tall */
export const Innsatt: React.FC<{ p: Pol; a: number }> = ({ p, a }) => {
  const n = p.length - 1;
  const grunn = a < 0 ? `(${minus(a)})` : String(a);
  const ledd = p.map((k, i) => ({ k, g: n - i })).filter((l) => l.k !== 0);
  return (
    <span className="nw">
      {ledd.map(({ k, g }, i) => {
        const abs = Math.abs(k);
        const fortegn = i === 0 ? (k < 0 ? '−' : null) : <Op>{k < 0 ? '−' : '+'}</Op>;
        const tall =
          g === 0 ? (
            abs
          ) : (
            <>
              {abs !== 1 && <>{abs}·</>}
              {grunn}
              {g > 1 && <sup>{g}</sup>}
            </>
          );
        return (
          <React.Fragment key={i}>
            {fortegn}
            {tall}
          </React.Fragment>
        );
      })}
    </span>
  );
};

/**
 * Polynomdivisjon stilt opp slik vi gjør det for hånd.
 * `vis` er hvor mange steg som vises (utelatt: alt). Det siste som kom til, får rød penn.
 */
export const LangDivisjon: React.FC<{ p: Pol; d: Pol; vis?: number; nuller?: boolean; ramme?: boolean }> = ({
  p,
  d,
  vis,
  nuller,
  ramme = true,
}) => {
  const N = p.length - 1;
  const alle = trinn(p, d);
  const total = antallSteg(p, d);
  const v = vis ?? total;
  const ny = (s: number) => (vis !== undefined && v === s ? ' ny' : '');
  const { r } = divider(p, d);
  const rest = r.some((x) => x !== 0);
  const vis0 = nuller || p.some((k) => k === 0);

  const opKol = (g: number) => 2 * (N - g) + 1;
  const kol = (g: number) => 2 * (N - g) + 2;
  const haleKol = 2 * (N + 1) + 1;

  const celler: React.ReactNode[] = [];

  /** Én rad med ledd. Første ledd har fortegnet sitt i leddet, resten i egen kolonne. */
  const rad = (ledd: Ledd[], row: number, key: string, cls: string, minus = false) => {
    ledd.forEach((l, i) => {
      const forste = i === 0;
      const siste = i === ledd.length - 1;
      const strek = minus ? ' strek' : '';
      const apne = forste && minus && <span className="apne">−(</span>;
      if (!forste)
        celler.push(
          <span key={key + 'o' + i} className={'ld-op' + strek + cls} style={{ gridRow: row, gridColumn: opKol(l.g) }}>
            {l.k < 0 ? '−' : '+'}
          </span>,
        );
      else if (l.k < 0)
        // Minus foran første ledd står i fortegnskolonnen, inntil leddet
        celler.push(
          <span key={key + 'o' + i} className={'ld-op tegn' + cls} style={{ gridRow: row, gridColumn: opKol(l.g) }}>
            <span className={'innhold' + strek}>
              {apne}−
            </span>
          </span>,
        );
      celler.push(
        <span key={key + 'l' + i} className={'ld' + strek + cls} style={{ gridRow: row, gridColumn: kol(l.g) }}>
          <span className="innhold">
            {l.k >= 0 && apne}
            <LeddAbs {...l} />
            {siste && minus && <span className="lukk">)</span>}
          </span>
        </span>,
      );
    });
  };

  // Dividenden
  rad(
    p.map((k, i) => ({ k, g: N - i })).filter((l, i) => i === 0 || l.k !== 0 || vis0),
    1,
    'p',
    '',
  );

  // Kvotienten bygges opp etter likhetstegnet
  const kvot = alle.filter((_, i) => v >= 3 * i + 1);
  celler.push(
    <span key="hale" className="hale" style={{ gridRow: 1, gridColumn: haleKol }}>
      <Op>:</Op>
      <Par p={d} />
      <Op>=</Op>
      {kvot.map(({ kvot: l }, i) => (
        <span key={i} className={'reveal' + ny(3 * i + 1)}>
          {i === 0 ? <L {...l} /> : <><Op>{l.k < 0 ? '−' : '+'}</Op><LeddAbs {...l} /></>}
        </span>
      ))}
      {v >= total && rest && (
        <span className={'reveal' + ny(total)}>
          <Op>{r.find((x) => x !== 0)! < 0 ? '−' : '+'}</Op>
          <Frac n={<P p={r.find((x) => x !== 0)! < 0 ? r.map((x) => -x) : r} />} d={<P p={d} />} />
        </span>
      )}
    </span>,
  );

  alle.forEach((t, i) => {
    if (v >= 3 * i + 2) rad(t.prod, 2 + 2 * i, 'm' + i, ' reveal' + ny(3 * i + 2), true);
    if (v >= 3 * i + 3) {
      const sisteRad = i === alle.length - 1;
      rad(
        t.diff,
        3 + 2 * i,
        'd' + i,
        ' reveal' + ny(3 * i + 3) + (sisteRad && v >= total ? ' rest' : ''),
      );
    }
  });

  return (
    <div className={'divwrap' + (ramme ? '' : ' plain')}>
      <div className={'langdiv' + (N >= 3 ? ' bred' : '')} role="img" aria-label="Polynomdivisjon stilt opp">
        {celler}
      </div>
    </div>
  );
};

/** Forklaring til steg nummer `steg` i LangDivisjon */
export const Forklaring: React.FC<{ p: Pol; d: Pol; steg: number }> = ({ p, d, steg }) => {
  const alle = trinn(p, d);
  const total = antallSteg(p, d);
  const M = d.length - 1;
  const dLedd = { k: d[0], g: M };
  if (steg <= 0)
    return (
      <p className="muted">
        Vi gjentar tre ting: <b>del</b>, <b>gang</b> og <b>trekk fra</b>. Trykk <b>Vis neste steg</b>.
      </p>
    );
  if (steg >= total) {
    const { r } = divider(p, d);
    const rest = r.some((x) => x !== 0);
    return rest ? (
      <div className="stack" style={{ gap: 8 }}>
        <p>
          Graden til <span className="pen">resten</span> er lavere enn graden til divisoren, så vi stopper. Resten er{' '}
          <span className="math pen">
            <P p={r} />
          </span>
          .
        </p>
        <p>Resten deles på divisoren og skrives til slutt i svaret:</p>
        <p className="math">
          <Div p={p} d={d} /> = <Svar p={p} d={d} />
        </p>
      </div>
    ) : (
      <div className="stack" style={{ gap: 8 }}>
        <p>
          Resten er <span className="pen">0</span>. Divisjonen går opp!
        </p>
        <p className="math">
          <Div p={p} d={d} /> = <Svar p={p} d={d} />
        </p>
      </div>
    );
  }
  const t = alle[Math.floor((steg - 1) / 3)];
  const fase = (steg - 1) % 3;
  if (fase === 0)
    return (
      <div className="stack" style={{ gap: 8 }}>
        <p>
          <b>Del</b> første ledd på første ledd i divisoren:
        </p>
        <p className="math">
          <L {...t.vindu[0]} /> : <L {...dLedd} /> = <span className="pen"><L {...t.kvot} /></span>
        </p>
        <p className="small muted">
          Hva må vi gange <L {...dLedd} /> med for å få <L {...t.vindu[0]} />?
        </p>
      </div>
    );
  if (fase === 1)
    return (
      <div className="stack" style={{ gap: 8 }}>
        <p>
          <b>Gang</b> <L {...t.kvot} /> med hele divisoren:
        </p>
        <p className="math">
          <LPar {...t.kvot} /> · <Par p={d} /> = <span className="pen"><Leddrekke ledd={t.prod} /></span>
        </p>
        <p className="small muted">Skriv svaret under, med minus foran parentesen.</p>
      </div>
    );
  return (
    <div className="stack" style={{ gap: 8 }}>
      <p>
        <b>Trekk fra</b> ledd for ledd. Det første leddet forsvinner alltid:
      </p>
      <div className="math">
        {t.vindu.map((l, j) => (
          <span className="mline" key={j}>
            <L {...l} /> − <LPar {...t.prod[j]} /> ={' '}
            {j === 0 ? '0' : <span className="pen"><L {...t.diff[j - 1]} /></span>}
          </span>
        ))}
      </div>
      <p className="small muted">
        {t.hentet ? (
          <>
            Hent ned neste ledd, <L {...t.hentet} />, og start på nytt.
          </>
        ) : (
          'Det er ingen flere ledd å hente ned.'
        )}
      </p>
    </div>
  );
};
