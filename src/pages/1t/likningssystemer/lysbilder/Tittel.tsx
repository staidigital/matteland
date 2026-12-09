import React from 'react';
import { FunkGraf } from '../../../../presentasjon/FunkGraf';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { KurveNavn } from '../../skjaeringspunkter/felles';
import { SysABC, XY } from '../felles';

export const TITTEL_STEG = 3;

const PAR1 = [1, 2, 3, 4, 5, 6, 7].map((x) => ({ x, y: 8 - x }));
const PAR2 = [2, 3, 4, 5, 6, 7].map((x) => ({ x, y: x - 2 }));

export const Tittel: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Matematikk 1T · Algebra</div>
    <h1>Likningssystemer</h1>
    <div className="cols wide-left">
      <div className="stack">
        <p className="lede">
          Jeg tenker på to tall. Summen er 8. <span className="nw">Hvilke tall er det?</span>
        </p>
        <p className="math">
          <XY a={1} b={1} /> = 8
        </p>
        <p>
          Det finnes mange svar: 1 og 7, 2 og 6, 3 og 5 … Én likning med to ukjente har{' '}
          {frag >= 1 ? (
            <>
              <b>uendelig mange løsninger</b>, og de ligger på en rett linje.
            </>
          ) : (
            'mange løsninger.'
          )}
        </p>
        {frag >= 2 && (
          <p className="reveal">
            Et hint til: <b>differansen er 2</b>, altså <span className="math nw"><XY a={1} b={-1} /> = 2</span>. Den likningen
            har også en hel linje med løsninger.
          </p>
        )}
        {frag >= 3 && (
          <div className="boxed reveal stack" style={{ gap: 6 }}>
            <span className="label">Likningssystem</span>
            <span>
              <SysABC
                r={[
                  [1, 1, 8],
                  [1, -1, 2],
                ]}
              />{' '}
              &nbsp;gir&nbsp; <span className="math nw">x = 5 og y = 3</span>
            </span>
            <span className="small">
              To likninger som skal stemme samtidig. Løsningen er tallparet som passer i begge, altså skjæringspunktet mellom
              linjene.
            </span>
          </div>
        )}
        <StepButtons frag={frag} setFrag={setFrag} steps={TITTEL_STEG} />
      </div>
      <FunkGraf
        kurver={[
          ...(frag >= 1 ? [{ f: (x: number) => 8 - x, farge: 'c1' }] : []),
          ...(frag >= 2 ? [{ f: (x: number) => x - 2, farge: 'c2' }] : []),
        ]}
        punkter={[
          ...PAR1.map((p) => ({ ...p, farge: 'c1' })),
          ...(frag >= 2 ? PAR2.map((p) => ({ ...p, farge: 'c2' })) : []),
          ...(frag >= 3 ? [{ x: 5, y: 3, farge: 'pen', navn: '(5 , 3)', plass: 'hoyre' as const }] : []),
        ]}
        ekstra={(s) => (
          <>
            {frag >= 1 && (
              <KurveNavn s={s} x={1.4} y={8.3} farge="c1">
                x + y = 8
              </KurveNavn>
            )}
            {frag >= 2 && (
              <KurveNavn s={s} x={6.4} y={6.6} farge="c2">
                x − y = 2
              </KurveNavn>
            )}
          </>
        )}
        xmin={-1}
        xmax={9}
        ymin={-1}
        ymax={9}
        h={400}
        title="Heltallige løsninger av x + y = 8 og x − y = 2 som punkter, og linjene de ligger på"
      />
    </div>
  </div>
);
