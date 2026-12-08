import React from 'react';
import { X } from '../../../../presentasjon/matte';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { Div, Innsatt, P, type Pol, divider, lin, verdi } from '../felles';

const RADER: [Pol, number][] = [
  [[1, 3, -7], 2],
  [[1, 0, -10, 5], -3],
  [[1, 2, -15], 3],
  [[2, 1, -13, 6], -3],
];

export const MONSTER_STEG = RADER.length + 1;

export const Monster: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Ser du et mønster?</div>
    <h2>Resten og P(a)</h2>
    <p>
      Her er de fire divisjonene vi har regnet. For hver av dem setter vi inn tallet <i className="v">a</i> som gjør
      divisoren lik null, i polynomet.
    </p>
    <div className="tablewrap">
      <table className="cases">
        <thead>
          <tr>
            <th>Divisjon</th>
            <th>Rest</th>
            <th>P(a)</th>
          </tr>
        </thead>
        <tbody>
          {RADER.map(([p, a], i) => (
            <tr key={i}>
              <td className="math">
                <Div p={p} d={lin(a)} />
              </td>
              <td className="math">
                <b>{String(divider(p, lin(a)).r[0]).replace('-', '−')}</b>
              </td>
              <td className="math">
                {frag > i ? (
                  <span className="reveal">
                    P({String(a).replace('-', '−')}) = <Innsatt p={p} a={a} /> ={' '}
                    <b className="pen">{String(verdi(p, a)).replace('-', '−')}</b>
                  </span>
                ) : (
                  <button className="btn" onClick={() => setFrag(i + 1)}>
                    Regn ut
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    {frag >= RADER.length + 1 && (
      <div className="boxed reveal">
        <span className="label">Mønsteret</span>
        Når vi deler <span className="math nw">P(<X />)</span> på{' '}
        <span className="math nw">
          (<X /> − <i className="v">a</i>)
        </span>
        , er resten lik <span className="math nw">P(<i className="v">a</i>)</span>.{' '}
        <span className="muted small">
          Eksempel: <span className="math nw"><P p={[1, 3, -7]} /></span> delt på{' '}
          <span className="math nw">(<X /> − 2)</span> gir rest 3, og P(2) = 3.
        </span>
      </div>
    )}
    <StepButtons frag={frag} setFrag={setFrag} steps={MONSTER_STEG} />
  </div>
);
