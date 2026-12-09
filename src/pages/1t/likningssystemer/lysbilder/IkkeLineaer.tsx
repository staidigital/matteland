import React from 'react';
import { FunkGraf } from '../../../../presentasjon/FunkGraf';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { KurveNavn } from '../../skjaeringspunkter/felles';
import { Sys, Uttr } from '../felles';

export const IKKE_LINEAER_STEG = 4;

const X = () => <i className="v">x</i>;
const Y = () => <i className="v">y</i>;
const parabel = (x: number) => x * x - 2 * x - 1;

export const IkkeLineaer: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Når systemet ikke er lineært</div>
    <h2 className="row" style={{ gap: '0.4em' }}>
      Løs{' '}
      <Sys
        l={[
          {
            v: <Y />,
            h: (
              <Uttr
                ledd={[
                  { k: 1, v: 'x²' },
                  { k: -2, v: 'x' },
                  { k: -1, v: '' },
                ]}
              />
            ),
          },
          { v: <Y />, h: <Uttr ledd={[{ k: 1, v: 'x' }, { k: 3, v: '' }]} /> },
        ]}
      />
    </h2>
    <div className="cols divcols faktor">
      <ol className="steps">
        {frag === 0 && (
          <p className="muted">
            Den ene likningen er en parabel, den andre en linje. Vi bruker innsettingsmetoden, men nå får vi en
            andregradslikning.
          </p>
        )}
        {frag >= 1 && (
          <li className="reveal">
            <span className="no">1</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>
                Begge står som <Y /> = …, så høyresidene må være like:
              </p>
              <p className="math">
                <X />
                <sup>2</sup> − 2<X /> − 1 = <X /> + 3
              </p>
            </div>
          </li>
        )}
        {frag >= 2 && (
          <li className="reveal">
            <span className="no">2</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Samle alt på én side og løs andregradslikningen:</p>
              <p className="math">
                <X />
                <sup>2</sup> − 3<X /> − 4 = 0 &nbsp;⇒&nbsp; (<X /> − 4)(<X /> + 1) = 0
              </p>
              <p className="math">
                <span className="pen"><X /> = −1</span> &nbsp;eller&nbsp; <span className="pen"><X /> = 4</span>
              </p>
            </div>
          </li>
        )}
        {frag >= 3 && (
          <li className="reveal">
            <span className="no">3</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>
                Finn <Y /> for hver <X />. Bruk den enkleste likningen, <Y /> = <X /> + 3:
              </p>
              <p className="math">
                <X /> = −1 gir <Y /> = 2 &nbsp;og&nbsp; <X /> = 4 gir <Y /> = 7
              </p>
            </div>
          </li>
        )}
        {frag >= 4 && (
          <li className="reveal">
            <span className="no">4</span>
            <div className="stack" style={{ gap: 4 }}>
              <div className="boxed inline">
                To løsninger: <span className="math nw">(−1 , 2)</span> og <span className="math nw">(4 , 7)</span>
              </div>
              <p className="small muted">
                En linje og en parabel kan krysse i 0, 1 eller 2 punkter. Derfor kan systemet ha 0, 1 eller 2 løsninger.
              </p>
            </div>
          </li>
        )}
      </ol>
      <div className="stack">
        <FunkGraf
          kurver={[
            { f: parabel, farge: 'c1' },
            { f: (x) => x + 3, farge: 'c2' },
          ]}
          punkter={
            frag >= 4
              ? [
                  { x: -1, y: 2, farge: 'pen', navn: '(−1 , 2)', plass: 'venstre' },
                  { x: 4, y: 7, farge: 'pen', navn: '(4 , 7)', plass: 'venstre' },
                ]
              : []
          }
          ekstra={(s) => (
            <>
              <KurveNavn s={s} x={2.3} y={-2.5} farge="c1">
                y = x² − 2x − 1
              </KurveNavn>
              <KurveNavn s={s} x={-2.8} y={-1.2} farge="c2">
                y = x + 3
              </KurveNavn>
            </>
          )}
          xmin={-3}
          xmax={6}
          ymin={-3}
          ymax={9}
          h={380}
          title="Parabelen y = x² − 2x − 1 og linja y = x + 3"
        />
        <StepButtons frag={frag} setFrag={setFrag} steps={IKKE_LINEAER_STEG} />
      </div>
    </div>
  </div>
);
