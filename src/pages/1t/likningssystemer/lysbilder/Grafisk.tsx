import React, { useState } from 'react';
import { FunkGraf } from '../../../../presentasjon/FunkGraf';
import { Slider } from '../../../../presentasjon/ui';
import { KurveNavn, pkt } from '../../skjaeringspunkter/felles';
import { Sys, T, Uttr } from '../felles';

/** Første linje er fast: y = 2x − 1 */
const A1 = 2;
const B1 = -1;

export const Grafisk: React.FC = () => {
  const [a, setA] = useState(-1);
  const [b, setB] = useState(5);
  const parallell = a === A1;
  const samme = parallell && b === B1;
  const x = (b - B1) / (A1 - a);
  const y = A1 * x + B1;
  const synlig = !parallell && Math.abs(x) <= 7 && Math.abs(y) <= 7;
  return (
    <div className="slide">
      <div className="kicker">Grafisk løsning</div>
      <h2>Løsningen er skjæringspunktet</h2>
      <div className="cols">
        <div className="stack">
          <p>
            Hver likning er en linje. Et punkt på begge linjene passer i begge likningene. Endre den andre linja og se hva som
            skjer.
          </p>
          <Sys
            l={[
              { v: <i className="v">y</i>, h: <Uttr ledd={[{ k: A1, v: 'x' }, { k: B1, v: '' }]} /> },
              { v: <i className="v">y</i>, h: <Uttr ledd={[{ k: a, v: 'x' }, { k: b, v: '' }]} /> },
            ]}
          />
          <Slider id="ls-a" label={<i className="v">a</i>} value={a} min={-3} max={3} step={0.5} onChange={setA} />
          <Slider id="ls-b" label={<i className="v">b</i>} value={b} min={-5} max={5} step={1} onChange={setB} />
          <div className="panel" role="status">
            {samme ? (
              <p>
                <b className="pen">Uendelig mange løsninger.</b> Linjene ligger oppå hverandre, så alle punktene på linja er
                løsninger.
              </p>
            ) : parallell ? (
              <p>
                <b className="pen">Ingen løsning.</b> Linjene er parallelle (samme stigningstall), så de krysser aldri.
              </p>
            ) : (
              <p>
                <b className="pen">Én løsning:</b> skjæringspunktet{' '}
                <span className="math nw">{pkt(x, y, 2)}</span>, altså{' '}
                <span className="math nw">
                  <i className="v">x</i> = <T n={Math.round(x * 100) / 100} /> og <i className="v">y</i> ={' '}
                  <T n={Math.round(y * 100) / 100} />
                </span>
                .
              </p>
            )}
          </div>
          <p className="small muted">
            Prøv <i className="v">a</i> = 2. Når blir det ingen løsning, og når blir det uendelig mange?
          </p>
        </div>
        <FunkGraf
          kurver={[
            { f: (t) => A1 * t + B1, farge: 'c1' },
            { f: (t) => a * t + b, farge: samme ? 'pen' : 'c2' },
          ]}
          punkter={synlig ? [{ x, y, farge: 'pen' }] : []}
          ekstra={(s) => (
            <KurveNavn s={s} x={-6.6} y={-5.6} farge="c1">
              y = 2x − 1
            </KurveNavn>
          )}
          xmin={-7}
          xmax={7}
          ymin={-7}
          ymax={7}
          h={420}
          title="To linjer og skjæringspunktet mellom dem"
        />
      </div>
    </div>
  );
};
