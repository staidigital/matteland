import React from 'react';
import { dec, gcd } from '../../../presentasjon/matte';
import './likningssystemer.css';

/** Ett ledd i et lineært uttrykk: koeffisient og variabel ('' for konstantledd) */
export type Ledd = { k: number; v: string };

const tall = (n: number) => dec(Math.abs(n), 3);

/** 3x − 2y + 5 med riktige fortegn, uten 1-ere og uten nulledd */
export const Uttr: React.FC<{ ledd: Ledd[] }> = ({ ledd }) => {
  const l = ledd.filter((x) => x.k !== 0);
  if (!l.length) return <span>0</span>;
  return (
    <span className="nw">
      {l.map(({ k, v }, i) => (
        <React.Fragment key={i}>
          {i === 0 ? k < 0 && '−' : <span className="op">{k < 0 ? '−' : '+'}</span>}
          {Math.abs(k) === 1 && v ? null : tall(k)}
          {v && <i className="v">{v}</i>}
        </React.Fragment>
      ))}
    </span>
  );
};

/** ax + by */
export const XY: React.FC<{ a: number; b: number }> = ({ a, b }) => (
  <Uttr
    ledd={[
      { k: a, v: 'x' },
      { k: b, v: 'y' },
    ]}
  />
);

/** Ett tall med ekte minustegn og komma */
export const T: React.FC<{ n: number }> = ({ n }) => <span>{dec(n, 3)}</span>;

export type Likning = { v: React.ReactNode; h: React.ReactNode; navn?: React.ReactNode };

/** Likningssystem med klammer, der likhetstegnene står under hverandre */
export const Sys: React.FC<{ l: Likning[] }> = ({ l }) => (
  <span className="sys math">
    {l.map((x, i) => (
      <React.Fragment key={i}>
        <span className="v">{x.v}</span>
        <span>=</span>
        <span className="h">{x.h}</span>
      </React.Fragment>
    ))}
  </span>
);

/** Systemet ax + by = c for hver rad */
export const SysABC: React.FC<{ r: [number, number, number][] }> = ({ r }) => (
  <Sys l={r.map(([a, b, c]) => ({ v: <XY a={a} b={b} />, h: <T n={c} /> }))} />
);

/** Linja ax + by = c som funksjon y(x). Forutsetter b ≠ 0. */
export const linje = (a: number, b: number, c: number) => (x: number) => (c - a * x) / b;

/** Løsningen av ax + by = c, dx + ey = f, eller null hvis den ikke er entydig */
export function los(a: number, b: number, c: number, d: number, e: number, f: number): { x: number; y: number } | null {
  const det = a * e - b * d;
  if (det === 0) return null;
  return { x: (c * e - b * f) / det, y: (a * f - c * d) / det };
}

export const lcm = (a: number, b: number) => Math.abs(a * b) / gcd(a, b);

/** Likningene lagt sammen under hverandre: hver rad er [a, b, c] for ax + by = c. Siste rad er summen. */
export const Addisjon: React.FC<{ rader: [number, number, number][]; vis?: number }> = ({ rader, vis = 3 }) => {
  const sum: [number, number, number] = [0, 1, 2].map((i) => rader.reduce((s, r) => s + r[i], 0)) as [
    number,
    number,
    number,
  ];
  const celler = (r: [number, number, number], i: number, cls = '') => {
    const [a, b, c] = r;
    return (
      <React.Fragment key={i}>
        <span className={'xl' + cls}>{a !== 0 ? <Uttr ledd={[{ k: a, v: 'x' }]} /> : b === 0 && '0'}</span>
        <span className={'yl' + cls}>
          {b !== 0 &&
            (a === 0 ? (
              <Uttr ledd={[{ k: b, v: 'y' }]} />
            ) : (
              <>
                <span className="op">{b < 0 ? '−' : '+'}</span>
                <Uttr ledd={[{ k: Math.abs(b), v: 'y' }]} />
              </>
            ))}
        </span>
        <span className={cls.trim()}>=</span>
        <span className={cls.trim()}>
          <T n={c} />
        </span>
      </React.Fragment>
    );
  };
  return (
    <span className="addtab">
      {rader.map((r, i) => celler(r, i))}
      {vis >= 3 && celler(sum, 9, ' strek reveal')}
    </span>
  );
};
