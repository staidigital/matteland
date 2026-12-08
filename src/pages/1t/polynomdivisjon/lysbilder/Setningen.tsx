import React, { useState } from 'react';
import { FunkGraf } from '../../../../presentasjon/FunkGraf';
import { X, minus } from '../../../../presentasjon/matte';
import { Slider } from '../../../../presentasjon/ui';
import { Innsatt, P, Par, type Pol, Svar, divider, lin, verdi } from '../felles';

const POLY: { p: Pol; navn: string }[] = [
  { p: [1, -3, -1, 3], navn: 'A' },
  { p: [1, 1, -4, -4], navn: 'B' },
  { p: [1, 0, -4, 1], navn: 'C' },
];

export const Setningen: React.FC = () => {
  const [valgt, setValgt] = useState(0);
  const [a, setA] = useState(2);
  const p = POLY[valgt].p;
  const pa = verdi(p, a);
  const rest = divider(p, lin(a)).r[0];
  const gaarOpp = pa === 0;
  const synlig = pa >= -12 && pa <= 12;
  return (
    <div className="slide">
      <div className="kicker">Nullpunktsetningen</div>
      <h2>Går divisjonen opp?</h2>
      <div className="boxed">
        <span className="label">Nullpunktsetningen</span>
        La <span className="math nw">P(<X />)</span> være et polynom og <i className="v">a</i> et tall. Hvis{' '}
        <span className="math nw">P(<i className="v">a</i>) = 0</span>, går divisjonen{' '}
        <span className="math nw">
          P(<X />) : (<X /> − <i className="v">a</i>)
        </span>{' '}
        opp.
      </div>
      <div className="cols">
        <div className="stack">
          <div className="row" role="group" aria-label="Velg polynom">
            {POLY.map((q, i) => (
              <button
                key={q.navn}
                className={'btn' + (valgt === i ? ' primary' : '')}
                aria-pressed={valgt === i}
                onClick={() => setValgt(i)}
              >
                <span className="math nw" style={{ fontSize: '1em' }}>
                  <P p={q.p} />
                </span>
              </button>
            ))}
          </div>
          <Slider id="ns-a" label={<i className="v">a</i>} value={a} min={-4} max={4} step={1} onChange={setA} />
          <div className="panel stack" style={{ gap: 6 }}>
            <p className="math">
              P({minus(a)}) = <Innsatt p={p} a={a} /> = <b className="pen">{minus(pa)}</b>
            </p>
            <p className="math">
              <Par p={p} /> : <Par p={lin(a)} /> = <Svar p={p} d={lin(a)} />
            </p>
            <p>
              Resten er <b className="pen">{minus(rest)}</b>.{' '}
              {gaarOpp ? (
                <span className="pill right">
                  Går opp: (<X /> {a > 0 ? '−' : '+'} {Math.abs(a)}) er en faktor
                </span>
              ) : (
                <span className="muted">Divisjonen går ikke opp.</span>
              )}
            </p>
          </div>
          <p className="small muted">
            Prøv alle tallene for hvert polynom. Hvilke verdier av <i className="v">a</i> gjør at divisjonen går opp? Hva
            ser du på grafen da?
          </p>
        </div>
        <FunkGraf
          kurver={[{ f: (x) => verdi(p, x) }]}
          punkter={synlig ? [{ x: a, y: pa, farge: gaarOpp ? 'c1' : 'pen', navn: `(${minus(a)} , ${minus(pa)})`, plass: pa >= 0 ? 'over' : 'under' }] : []}
          xmin={-5}
          xmax={5}
          ymin={-12}
          ymax={12}
          ysteg={2}
          yetikett={4}
          h={420}
          title="Grafen til det valgte polynomet med punktet (a, P(a))"
        />
      </div>
    </div>
  );
};
