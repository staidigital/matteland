import React from 'react';
import { FunkGraf } from '../../../../presentasjon/FunkGraf';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { Addisjon as Sum, SysABC, linje } from '../felles';

export const ADDISJON_STEG = 4;

const X = () => <i className="v">x</i>;
const Y = () => <i className="v">y</i>;

export const Addisjon: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Addisjonsmetoden</div>
    <h2 className="row" style={{ gap: '0.4em' }}>
      Løs{' '}
      <SysABC
        r={[
          [3, 4, 10],
          [5, -2, 34],
        ]}
      />
    </h2>
    <div className="cols divcols faktor">
      <ol className="steps">
        {frag >= 1 && (
          <li className="reveal">
            <span className="no">1</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>
                Gang den andre likningen med 2, så <Y /> får motsatte tall foran seg (4<Y /> og −4<Y />):
              </p>
              <p className="math">
                2 · (5<X /> − 2<Y />) = 2 · 34 &nbsp;⇒&nbsp; 10<X /> − 4<Y /> = 68
              </p>
              <p className="small muted">Gang alle leddene, også høyresiden.</p>
            </div>
          </li>
        )}
        {frag >= 2 && (
          <li className="reveal">
            <span className="no">2</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>
                Legg sammen likningene, venstre side for seg og høyre side for seg. <Y /> forsvinner:
              </p>
              <div className="row" style={{ alignItems: 'flex-end', gap: 16 }}>
                <Sum
                  rader={[
                    [3, 4, 10],
                    [10, -4, 68],
                  ]}
                />
                <span className="math">
                  ⇒ &nbsp;<span className="pen"><X /> = 6</span>
                </span>
              </div>
            </div>
          </li>
        )}
        {frag >= 3 && (
          <li className="reveal">
            <span className="no">3</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Sett inn i en av de opprinnelige likningene:</p>
              <p className="math">
                3 · 6 + 4<Y /> = 10 &nbsp;⇒&nbsp; 4<Y /> = −8 &nbsp;⇒&nbsp; <span className="pen"><Y /> = −2</span>
              </p>
            </div>
          </li>
        )}
        {frag >= 4 && (
          <li className="reveal">
            <span className="no">4</span>
            <div className="boxed math inline">
              <X /> = 6 og <Y /> = −2
            </div>
          </li>
        )}
      </ol>
      <div className="stack">
        {frag >= 4 ? (
          <FunkGraf
            kurver={[
              { f: linje(3, 4, 10), farge: 'c1' },
              { f: linje(5, -2, 34), farge: 'c2' },
            ]}
            punkter={[{ x: 6, y: -2, farge: 'pen', navn: '(6 , −2)', plass: 'hoyre' }]}
            xmin={-1}
            xmax={9}
            ymin={-7}
            ymax={4}
            h={320}
            title="Linjene 3x + 4y = 10 og 5x − 2y = 34 krysser i (6, −2)"
          />
        ) : (
          <div className="panel stack" style={{ gap: 8 }}>
            <h3>Hvorfor ikke innsetting?</h3>
            <p>
              Ingen variabel står alene. Isolerer vi <X /> i første likning, får vi brøker:{' '}
              <span className="math nw">
                <X /> = <span className="frac"><span>10 − 4<Y /></span><span>3</span></span>
              </span>
              .
            </p>
            <p>
              <b>Idé:</b> Gang likningene slik at én variabel får motsatte tall foran seg. Når vi legger sammen, forsvinner den.
            </p>
            <p className="small muted">
              Det er lov å legge sammen to likninger fordi vi legger like store tall til på begge sider.
            </p>
          </div>
        )}
        <StepButtons frag={frag} setFrag={setFrag} steps={ADDISJON_STEG} />
      </div>
    </div>
  </div>
);
