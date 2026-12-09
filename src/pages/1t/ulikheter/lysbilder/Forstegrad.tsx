import React from 'react';
import { FunkGraf } from '../../../../presentasjon/FunkGraf';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { KurveNavn } from '../../skjaeringspunkter/felles';
import { Tallinje } from '../felles';

export const FORSTEGRAD_STEG = 4;

const X = () => <i className="v">x</i>;

export const Forstegrad: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Ulikheter av første grad</div>
    <h2>
      Løs{' '}
      <span className="math nw">
        3 − 2<X /> ≥ <X /> − 9
      </span>
    </h2>
    <div className="cols ucols">
      <ol className="steps">
        {frag === 0 && <p className="muted">Vi løser som en likning: samle x-leddene på én side og tallene på den andre.</p>}
        {frag >= 1 && (
          <li className="reveal">
            <span className="no">1</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Flytt over og trekk sammen:</p>
              <p className="math">
                −2<X /> − <X /> ≥ −9 − 3 &nbsp;⇒&nbsp; −3<X /> ≥ −12
              </p>
            </div>
          </li>
        )}
        {frag >= 2 && (
          <li className="reveal">
            <span className="no">2</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>
                Del på −3. Det er et negativt tall, så <b className="pen">tegnet snur</b>:
              </p>
              <p className="math">
                <span className="frac">
                  <span>−3<X /></span>
                  <span>−3</span>
                </span>{' '}
                <span className="pen">≤</span>{' '}
                <span className="frac">
                  <span>−12</span>
                  <span>−3</span>
                </span>{' '}
                &nbsp;⇒&nbsp; <X /> ≤ 4
              </p>
            </div>
          </li>
        )}
        {frag >= 3 && (
          <li className="reveal">
            <span className="no">3</span>
            <div className="stack" style={{ gap: 6 }}>
              <div className="boxed math inline">
                <X /> ≤ 4, &nbsp;altså&nbsp; <X /> ∈ ⟨← , 4]
              </div>
              <Tallinje min={-2} max={8} omrader={[{ fra: -Infinity, til: 4, tilMed: true }]} title="Alle tall til og med 4" />
              <p className="small muted">
                Kontroll med <X /> = 0: 3 − 0 = 3 og 0 − 9 = −9, og 3 ≥ −9 ✓. Lukket ring og ] fordi 4 er med.
              </p>
            </div>
          </li>
        )}
      </ol>
      <div className="stack">
        {frag >= 4 ? (
          <div className="reveal stack" style={{ gap: 6 }}>
            <FunkGraf
              kurver={[
                { f: (x) => 3 - 2 * x, farge: 'c1' },
                { f: (x) => x - 9, farge: 'c2' },
                { f: (x) => 3 - 2 * x, farge: 'pen', til: 4 },
              ]}
              punkter={[{ x: 4, y: -5, farge: 'pen', navn: '(4 , −5)', plass: 'hoyre' }]}
              ekstra={(s) => (
                <>
                  <KurveNavn s={s} x={-3.6} y={8.6} farge="c1">
                    f(x) = 3 − 2x
                  </KurveNavn>
                  <KurveNavn s={s} x={4.6} y={-2.6} farge="c2">
                    g(x) = x − 9
                  </KurveNavn>
                </>
              )}
              xmin={-4}
              xmax={8}
              ymin={-12}
              ymax={10}
              ysteg={2}
              yetikett={4}
              h={340}
              title="f(x) = 3 − 2x ligger over g(x) = x − 9 når x ≤ 4"
            />
            <p className="small">
              <b>Grafisk:</b> Venstre side er <i className="v">f</i>, høyre side er <i className="v">g</i>. Ulikheten
              stemmer der grafen til <i className="v">f</i> ligger over (eller på) grafen til <i className="v">g</i>, altså
              til venstre for skjæringspunktet.
            </p>
          </div>
        ) : (
          <div className="panel stack" style={{ gap: 6 }}>
            <h3>Som en likning, nesten</h3>
            <p>Vi kan legge til, trekke fra, gange og dele på begge sider.</p>
            <p>
              Ganger eller deler vi med et negativt tall, <b>snur</b> vi tegnet.
            </p>
            <p className="small muted">
              Tips: Vil du unngå å dele på et negativt tall, kan du samle <X />-leddene på den siden der de blir positive.
            </p>
          </div>
        )}
        <StepButtons frag={frag} setFrag={setFrag} steps={FORSTEGRAD_STEG} />
      </div>
    </div>
  </div>
);
