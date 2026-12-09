import React from 'react';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { Fortegnsskjema, Legende, Tallinje, lin } from '../felles';

export const ANDREGRAD_STEG = 4;

const X = () => <i className="v">x</i>;

const FAKTORER = [
  lin(1, 4, <>(<X /> + 4)</>),
  lin(1, -2, <>(<X /> − 2)</>),
];

export const Andregrad: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Ulikheter av andre grad</div>
    <h2>
      Løs{' '}
      <span className="math nw">
        <X />
        <sup>2</sup> + 2<X /> ≤ 8
      </span>
    </h2>
    <div className="cols ucols">
      <ol className="steps">
        {frag === 0 && (
          <p className="muted">
            Fortegnslinjer forteller når et uttrykk er større eller mindre enn 0. Derfor må vi først få 0 alene på én side.
          </p>
        )}
        {frag >= 1 && (
          <li className="reveal">
            <span className="no">1</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Få 0 på høyre side:</p>
              <p className="math">
                <X />
                <sup>2</sup> + 2<X /> − 8 ≤ 0
              </p>
            </div>
          </li>
        )}
        {frag >= 2 && (
          <li className="reveal">
            <span className="no">2</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Faktoriser. Nullpunktene er −4 og 2 (sum −2, produkt −8, eller abc-formelen):</p>
              <p className="math">
                (<X /> + 4)(<X /> − 2) ≤ 0
              </p>
            </div>
          </li>
        )}
        {frag >= 3 && (
          <li className="reveal">
            <span className="no">3</span>
            <p>Lag fortegnslinjer for faktorene og produktet.</p>
          </li>
        )}
        {frag >= 4 && (
          <li className="reveal">
            <span className="no">4</span>
            <div className="stack" style={{ gap: 6 }}>
              <p>
                Vi vil ha <b>negativ eller 0</b>: der produktlinja er stiplet, og nullpunktene er med.
              </p>
              <div className="boxed math inline">
                <X /> ∈ [−4 , 2]
              </div>
            </div>
          </li>
        )}
      </ol>
      <div className="stack">
        {frag >= 3 ? (
          <div className="reveal stack" style={{ gap: 8 }}>
            <Fortegnsskjema
              faktorer={FAKTORER}
              resultat={
                <>
                  (<X /> + 4)(<X /> − 2)
                </>
              }
              marker={frag >= 4 ? (v) => v <= 0 : undefined}
              title="Fortegnsskjema for (x + 4)(x − 2)"
            />
            <Legende />
            {frag >= 4 && (
              <Tallinje min={-6} max={4} omrader={[{ fra: -4, til: 2, fraMed: true, tilMed: true }]} title="Intervallet fra −4 til 2" />
            )}
          </div>
        ) : (
          <div className="panel muted small">Fortegnsskjemaet kommer i steg 3.</div>
        )}
        <StepButtons frag={frag} setFrag={setFrag} steps={ANDREGRAD_STEG} />
      </div>
    </div>
  </div>
);
