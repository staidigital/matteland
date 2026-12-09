import React from 'react';
import { FunkGraf } from '../../../../presentasjon/FunkGraf';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { Addisjon, SysABC, linje } from '../felles';

export const INGEN_STEG = 2;

export const IngenUendelig: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Ingen eller uendelig mange løsninger</div>
    <h2>Når begge variablene forsvinner</h2>
    <div className="grid2">
      <div
        className="panel"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)',
          gap: 14,
          alignItems: 'start',
        }}
      >
        <div className="stack" style={{ gap: 10 }}>
          <SysABC
            r={[
              [2, -1, 3],
              [4, -2, 1],
            ]}
          />
          {frag >= 1 ? (
            <div className="reveal stack" style={{ gap: 8 }}>
              <p className="small">Gang første likning med −2 og legg sammen:</p>
              <Addisjon
                rader={[
                  [-4, 2, -6],
                  [4, -2, 1],
                ]}
              />
              <p>
                <b className="pen">0 = −5 er aldri sant.</b> Systemet har <b>ingen løsning</b>. Linjene er parallelle.
              </p>
            </div>
          ) : (
            <button className="btn" onClick={() => setFrag(1)} style={{ alignSelf: 'start' }}>
              Regn ut
            </button>
          )}
        </div>
        {frag >= 1 ? (
          <div className="reveal">
            <FunkGraf
              kurver={[
                { f: linje(2, -1, 3), farge: 'c1' },
                { f: linje(4, -2, 1), farge: 'c2' },
              ]}
              xmin={-4}
              xmax={4}
              ymin={-5}
              ymax={5}
              h={480}
              title="To parallelle linjer som aldri krysser"
            />
          </div>
        ) : (
          <div />
        )}
      </div>
      <div
        className="panel"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)',
          gap: 14,
          alignItems: 'start',
        }}
      >
        <div className="stack" style={{ gap: 10 }}>
          <SysABC
            r={[
              [1, 3, 4],
              [2, 6, 8],
            ]}
          />
          {frag >= 2 ? (
            <div className="reveal stack" style={{ gap: 8 }}>
              <p className="small">Gang første likning med −2 og legg sammen:</p>
              <Addisjon
                rader={[
                  [-2, -6, -8],
                  [2, 6, 8],
                ]}
              />
              <p>
                <b className="pen">0 = 0 er alltid sant.</b> Den andre likningen er bare den første ganget med 2. Det er
                samme linje, og systemet har <b>uendelig mange løsninger</b>.
              </p>
            </div>
          ) : (
            <button className="btn" onClick={() => setFrag(2)} style={{ alignSelf: 'start' }} disabled={frag < 1}>
              Regn ut
            </button>
          )}
        </div>
        {frag >= 2 ? (
          <div className="reveal">
            <FunkGraf
              kurver={[{ f: linje(1, 3, 4), farge: 'pen' }]}
              xmin={-4}
              xmax={4}
              ymin={-5}
              ymax={5}
              h={480}
              title="To likninger som gir samme linje"
            />
          </div>
        ) : (
          <div />
        )}
      </div>
    </div>
    <StepButtons frag={frag} setFrag={setFrag} steps={INGEN_STEG} />
  </div>
);
