import React from 'react';
import { FunkGraf } from '../../../../presentasjon/FunkGraf';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { SysABC, linje } from '../felles';

export const INNSETTING_STEG = 5;

const X = () => <i className="v">x</i>;
const Y = () => <i className="v">y</i>;

export const Innsetting: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Innsettingsmetoden</div>
    <h2 className="row" style={{ gap: '0.4em' }}>
      Løs{' '}
      <SysABC
        r={[
          [1, 2, 1],
          [3, -1, 17],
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
                Få én variabel alene. I første likning står <X /> uten tall foran:
              </p>
              <p className="math">
                <X /> = 1 − 2<Y />
              </p>
            </div>
          </li>
        )}
        {frag >= 2 && (
          <li className="reveal">
            <span className="no">2</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>
                Sett uttrykket inn for <X /> i den <b>andre</b> likningen. Husk parentes:
              </p>
              <p className="math">
                3<span className="pen">(1 − 2<Y />)</span> − <Y /> = 17
              </p>
            </div>
          </li>
        )}
        {frag >= 3 && (
          <li className="reveal">
            <span className="no">3</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Nå er det én ukjent. Løs likningen:</p>
              <p className="math">
                3 − 6<Y /> − <Y /> = 17 &nbsp;⇒&nbsp; −7<Y /> = 14 &nbsp;⇒&nbsp; <span className="pen"><Y /> = −2</span>
              </p>
            </div>
          </li>
        )}
        {frag >= 4 && (
          <li className="reveal">
            <span className="no">4</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>
                Sett <Y /> = −2 inn i uttrykket for <X />:
              </p>
              <p className="math">
                <X /> = 1 − 2 · (−2) = 1 + 4 = <span className="pen">5</span>
              </p>
            </div>
          </li>
        )}
        {frag >= 5 && (
          <li className="reveal">
            <span className="no">5</span>
            <div className="stack" style={{ gap: 4 }}>
              <div className="boxed math inline">
                <X /> = 5 og <Y /> = −2
              </div>
              <p className="small muted">
                Kontroll: 5 + 2 · (−2) = 1 ✓ og 3 · 5 − (−2) = 17 ✓
              </p>
            </div>
          </li>
        )}
      </ol>
      <div className="stack">
        {frag >= 5 ? (
          <div className="reveal stack" style={{ gap: 6 }}>
            <FunkGraf
              kurver={[
                { f: linje(1, 2, 1), farge: 'c1' },
                { f: linje(3, -1, 17), farge: 'c2' },
              ]}
              punkter={[{ x: 5, y: -2, farge: 'pen', navn: '(5 , −2)', plass: 'hoyre' }]}
              xmin={-2}
              xmax={8}
              ymin={-6}
              ymax={4}
              h={320}
              title="Linjene x + 2y = 1 og 3x − y = 17 krysser i (5, −2)"
            />
            <p className="small muted">Linjene krysser i (5 , −2), samme svar som vi regnet oss fram til.</p>
          </div>
        ) : (
          <div className="panel stack" style={{ gap: 8 }}>
            <h3>Innsettingsmetoden</h3>
            <ol style={{ margin: 0, paddingLeft: '1.2em' }}>
              <li>Få én variabel alene i én av likningene.</li>
              <li>Sett uttrykket inn i den andre likningen.</li>
              <li>Løs, og sett svaret inn igjen for å finne den andre variabelen.</li>
            </ol>
            <p className="small muted">
              Kjenner du igjen dette? Når begge likningene står som <span className="nw">y = …</span>, er innsetting det samme
              som å løse f(x) = g(x) for å finne skjæringspunktet.
            </p>
          </div>
        )}
        <StepButtons frag={frag} setFrag={setFrag} steps={INNSETTING_STEG} />
      </div>
    </div>
  </div>
);
