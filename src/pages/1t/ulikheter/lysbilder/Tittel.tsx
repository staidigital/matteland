import React, { useState } from 'react';
import { dec } from '../../../../presentasjon/matte';
import { type LysbildeProps, Slider, StepButtons } from '../../../../presentasjon/ui';
import { Tallinje } from '../felles';

export const TITTEL_STEG = 1;

const X = () => <i className="v">x</i>;

export const Tittel: React.FC<LysbildeProps> = ({ frag, setFrag }) => {
  const [x, setX] = useState(1);
  const v = 2 * x - 1;
  const sann = v > 5;
  return (
    <div className="slide">
      <div className="kicker">Matematikk 1T · Algebra</div>
      <h1>Ulikheter</h1>
      <p className="lede">
        En likning har som regel noen få løsninger. En ulikhet har et helt område av løsninger.
      </p>
      <div className="cols">
        <div className="stack">
          <div className="tablewrap">
            <table className="cases">
              <tbody>
                <tr>
                  <td className="math">&lt;</td>
                  <td>mindre enn</td>
                  <td className="math">&gt;</td>
                  <td>større enn</td>
                </tr>
                <tr>
                  <td className="math">≤</td>
                  <td>mindre enn eller lik</td>
                  <td className="math">≥</td>
                  <td>større enn eller lik</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Hvilke tall kan <X /> være for at{' '}
            <span className="math nw">
              2<X /> − 1 &gt; 5
            </span>
            ? Prøv med glidebryteren.
          </p>
          <Slider id="ul-x" label={<X />} value={x} min={-2} max={8} step={0.5} onChange={setX} />
          <p className="math" role="status">
            2 · {x < 0 ? `(${dec(x)})` : dec(x)} − 1 = {dec(v)}{' '}
            <span className={sann ? 'right' : 'wrong'}>{sann ? '> 5 ✓' : '≤ 5 ✗'}</span>
          </p>
        </div>
        <div className="stack">
          <Tallinje
            min={-2}
            max={8}
            punkt={x}
            omrader={frag >= 1 ? [{ fra: 3, til: Infinity }] : []}
            title="Tallinje fra −2 til 8 med valgt x"
          />
          {frag >= 1 ? (
            <div className="boxed reveal stack" style={{ gap: 6 }}>
              <span className="label">Løsningen</span>
              <span className="math">
                <X /> &gt; 3, &nbsp;altså&nbsp; <X /> ∈ ⟨3 , →⟩
              </span>
              <span className="small">
                Åpen ring og ⟨ betyr at 3 ikke er med: 2 · 3 − 1 = 5, og 5 er ikke større enn 5.
              </span>
            </div>
          ) : (
            <p className="muted small">Hvor går grensen mellom ✓ og ✗?</p>
          )}
          <StepButtons frag={frag} setFrag={setFrag} steps={TITTEL_STEG} />
        </div>
      </div>
    </div>
  );
};
