import React, { useLayoutEffect, useRef, useState } from 'react';
import { dec } from '../../../presentasjon/matte';
import './ulikheter.css';

/** Tall med ekte minustegn og komma, og halve som brøk-tekst: 5/2 */
export const tall = (v: number) => {
  if (Number.isInteger(v)) return dec(v);
  for (const d of [2, 3, 4, 5])
    if (Number.isInteger(Math.round(v * d * 1e9) / 1e9)) return `${dec(Math.round(v * d))}/${d}`;
  return dec(v);
};

/** Intervall med norsk skrivemåte: [a , b⟩, ⟨← , 4], ⟨3 , →⟩ */
export const intervall = (a: number, b: number, aMed: boolean, bMed: boolean) =>
  `${isFinite(a) && aMed ? '[' : '⟨'}${isFinite(a) ? tall(a) : '←'} , ${isFinite(b) ? tall(b) : '→'}${isFinite(b) && bMed ? ']' : '⟩'}`;

export type Omrade = { fra: number; til: number; fraMed?: boolean; tilMed?: boolean };

/** Tallinje fra min til max med løsningsområder og et valgfritt markert punkt */
export const Tallinje: React.FC<{
  min: number;
  max: number;
  omrader?: Omrade[];
  punkt?: number;
  steg?: number;
  title: string;
}> = ({ min, max, omrader = [], punkt, steg = 1, title }) => {
  const W = 640;
  const H = 70;
  const pad = 24;
  const sx = (x: number) => pad + ((x - min) / (max - min)) * (W - 2 * pad);
  const y = 30;
  const merker: number[] = [];
  for (let t = Math.ceil(min); t <= max; t += steg) merker.push(t);
  return (
    <div className="tallinje">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        <line className="tl-akse" x1={pad - 14} x2={W - 6} y1={y} y2={y} />
        <path className="tl-akse" d={`M${W - 14} ${y - 6} L${W - 6} ${y} L${W - 14} ${y + 6}`} fill="none" />
        {merker.map((t) => (
          <g key={t}>
            <line className="tl-akse" x1={sx(t)} x2={sx(t)} y1={y - 5} y2={y + 5} />
            <text className="tl-tall" x={sx(t)} y={y + 26} textAnchor="middle">
              {dec(t)}
            </text>
          </g>
        ))}
        {omrader.map((o, i) => {
          const a = isFinite(o.fra) ? sx(o.fra) : pad - 14;
          const b = isFinite(o.til) ? sx(o.til) : W - 10;
          return (
            <g key={i}>
              <line className="tl-band" x1={a} x2={b} y1={y} y2={y} />
              {isFinite(o.fra) && (
                <circle className="tl-pkt" cx={a} cy={y} r={6} fill={o.fraMed ? 'var(--pen)' : 'var(--card)'} />
              )}
              {isFinite(o.til) && (
                <circle className="tl-pkt" cx={b} cy={y} r={6} fill={o.tilMed ? 'var(--pen)' : 'var(--card)'} />
              )}
            </g>
          );
        })}
        {punkt !== undefined && <path className="tl-x" d={`M${sx(punkt)} ${y - 9} l-7 -12 h14 z`} />}
      </svg>
    </div>
  );
};

/** En faktor i fortegnsskjemaet: navn, funksjonen og nullpunktet (null for konstanter) */
export type Faktor = { navn: React.ReactNode; f: (x: number) => number; null: number | null; nevner?: boolean };

/**
 * Fortegnsskjema. Punktene er ikke i målestokk, bare i riktig rekkefølge.
 * `vis` er antall rader som vises, med resultatraden til slutt (vis > antall faktorer).
 * `marker` farger intervallene (og punktene) som er med i løsningen.
 */
export const Fortegnsskjema: React.FC<{
  faktorer: Faktor[];
  resultat?: React.ReactNode;
  vis?: number;
  marker?: (verdi: number) => boolean;
  title: string;
}> = ({ faktorer, resultat, vis = Infinity, marker, title }) => {
  const punkter = [...new Set(faktorer.map((f) => f.null).filter((p): p is number => p !== null))].sort(
    (a, b) => a - b,
  );
  // Tegn i faktiske piksler, så tall og symboler ikke strekkes
  const ref = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(420);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(160, el.clientWidth)));
    ro.observe(el);
    setW(Math.max(160, el.clientWidth));
    return () => ro.disconnect();
  }, []);
  const n = punkter.length;
  const px = (i: number) => ((i + 1) / (n + 1)) * W;
  // Testpunkter mellom nullpunktene
  const test = [punkter[0] - 1, ...punkter.slice(1).map((p, i) => (p + punkter[i]) / 2), punkter[n - 1] + 1];
  const kanter = [0, ...punkter.map((_, i) => px(i)), W];
  const RH = 34;
  const synlige = faktorer.slice(0, vis);
  const visResultat = resultat !== undefined && vis > faktorer.length;

  const verdiProdukt = (x: number) => faktorer.reduce((s, f) => (f.nevner ? s / f.f(x) : s * f.f(x)), 1);

  const rad = (fortegn: number[], nuller: boolean[], brudd: boolean[], band = false) => (
    <svg viewBox={`0 0 ${W} ${RH}`} width={W} height={RH} style={{ width: W, height: RH }}>
      {band &&
        marker &&
        fortegn.map((v, i) =>
          marker(v) ? (
            <rect
              key={'b' + i}
              className="fs-band"
              x={kanter[i]}
              y={4}
              width={kanter[i + 1] - kanter[i]}
              height={RH - 8}
            />
          ) : null,
        )}
      {punkter.map((_, i) => (
        <line key={'v' + i} className="fs-vert" x1={px(i)} x2={px(i)} y1={0} y2={RH} />
      ))}
      {fortegn.map((v, i) => (
        <line
          key={i}
          className={v > 0 ? 'fs-pos' : 'fs-neg'}
          x1={kanter[i] + (i > 0 && (nuller[i - 1] || brudd[i - 1]) ? 9 : 0)}
          x2={kanter[i + 1] - (i < punkter.length && (nuller[i] || brudd[i]) ? 9 : 0)}
          y1={RH / 2}
          y2={RH / 2}
        />
      ))}
      {punkter.map((_, i) =>
        brudd[i] ? (
          <path
            key={'x' + i}
            className="fs-brudd"
            d={`M${px(i) - 6} ${RH / 2 - 7} L${px(i) + 6} ${RH / 2 + 7} M${px(i) + 6} ${RH / 2 - 7} L${px(i) - 6} ${RH / 2 + 7}`}
          />
        ) : nuller[i] ? (
          <g key={'n' + i}>
            {band && marker && marker(0) && <circle cx={px(i)} cy={RH / 2} r={11} fill="var(--hl)" />}
            <text className="fs-null" x={px(i)} y={RH / 2 + 6} textAnchor="middle">
              0
            </text>
          </g>
        ) : null,
      )}
    </svg>
  );

  return (
    <div className="fskjema" role="img" aria-label={title}>
      <span />
      <div ref={ref} style={{ minWidth: 0 }}>
        <svg viewBox={`0 0 ${W} 34`} width={W} height={34} style={{ width: W, height: 34 }}>
          <line className="tl-akse" x1={0} x2={W - 4} y1={26} y2={26} />
          <path className="tl-akse" d={`M${W - 12} 20 L${W - 4} 26 L${W - 12} 32`} fill="none" />
          {punkter.map((p, i) => (
            <text key={i} className="tl-tall" x={px(i)} y={16} textAnchor="middle">
              {tall(p)}
            </text>
          ))}
          <text className="tl-tall" x={W - 8} y={16} textAnchor="end" fontStyle="italic">
            x
          </text>
        </svg>
      </div>
      {synlige.map((f, k) => (
        <React.Fragment key={k}>
          <span className="fs-navn reveal">{f.navn}</span>
          <div className="reveal">
            {rad(
              test.map((t) => f.f(t)),
              punkter.map((p) => f.null === p),
              punkter.map(() => false),
            )}
          </div>
        </React.Fragment>
      ))}
      {visResultat && (
        <>
          <span className="fs-navn sum reveal">{resultat}</span>
          <div className="reveal">
            {rad(
              test.map(verdiProdukt),
              punkter.map(
                (p) =>
                  faktorer.some((f) => f.null === p && !f.nevner) && !faktorer.some((f) => f.null === p && f.nevner),
              ),
              punkter.map((p) => faktorer.some((f) => f.null === p && f.nevner)),
              true,
            )}
          </div>
        </>
      )}
    </div>
  );
};

/** Forklaring av symbolene i fortegnsskjemaet */
export const Legende: React.FC<{ brudd?: boolean }> = ({ brudd }) => (
  <div className="fs-legende">
    <span>
      <svg width="34" height="10">
        <line className="fs-pos" x1="0" x2="34" y1="5" y2="5" />
      </svg>{' '}
      positiv
    </span>
    <span>
      <svg width="34" height="10">
        <line className="fs-neg" x1="0" x2="34" y1="5" y2="5" />
      </svg>{' '}
      negativ
    </span>
    <span>
      <b style={{ color: 'var(--ink)', fontFamily: 'var(--f-math)' }}>0</b> nullpunkt
    </span>
    {brudd && (
      <span>
        <b style={{ color: 'var(--ink)' }}>×</b> bruddpunkt (ikke definert)
      </span>
    )}
  </div>
);

/** Lineær faktor ax + b med navn */
export const lin = (a: number, b: number, navn: React.ReactNode, nevner = false): Faktor => ({
  navn,
  f: (x) => a * x + b,
  null: a === 0 ? null : -b / a,
  nevner,
});
