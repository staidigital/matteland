import React from 'react';
import { Frac } from '../../../../presentasjon/matte';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { Fortegnsskjema, Legende, lin } from '../felles';

export const RASJONAL_STEG = 4;

const X = () => <i className="v">x</i>;

const FAKTORER = [
  lin(-1, 5, <>−<X /> + 5</>),
  lin(1, -1, <><X /> − 1</>, true),
];

export const Rasjonal: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Rasjonale ulikheter</div>
    <h2>
      Løs{' '}
      <span className="math nw">
        <Frac n={<><X /> + 3</>} d={<><X /> − 1</>} /> ≥ 2
      </span>
    </h2>
    <div className="cols ucols">
      <ol className="steps">
        {frag === 0 && (
          <div className="panel stack" style={{ gap: 6 }}>
            <h3>Hvorfor ikke gange med nevneren?</h3>
            <p>
              Vi vet ikke om <span className="math nw"><X /> − 1</span> er positiv eller negativ. Da vet vi ikke om tegnet
              skal snu. I stedet samler vi alt på én brøkstrek og bruker fortegnslinjer.
            </p>
          </div>
        )}
        {frag >= 1 && (
          <li className="reveal">
            <span className="no">1</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Få 0 på høyre side, og skriv 2 med samme nevner:</p>
              <p className="math">
                <Frac n={<><X /> + 3</>} d={<><X /> − 1</>} /> −{' '}
                <Frac n={<>2(<X /> − 1)</>} d={<><X /> − 1</>} /> ≥ 0
              </p>
            </div>
          </li>
        )}
        {frag >= 2 && (
          <li className="reveal">
            <span className="no">2</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Trekk sammen på én brøkstrek. Pass på minus foran parentesen:</p>
              <p className="math">
                <Frac n={<><X /> + 3 − 2<X /> + 2</>} d={<><X /> − 1</>} /> ≥ 0 &nbsp;⇒&nbsp;{' '}
                <Frac n={<>−<X /> + 5</>} d={<><X /> − 1</>} /> ≥ 0
              </p>
            </div>
          </li>
        )}
        {frag >= 4 && (
          <li className="reveal">
            <span className="no">3</span>
            <div className="stack" style={{ gap: 6 }}>
              <p>
                Positiv eller 0. Nullpunktet 5 er med, men <b>bruddpunktet 1 er aldri med</b>: der er brøken ikke definert.
              </p>
              <div className="boxed math inline">
                <X /> ∈ ⟨1 , 5]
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
              resultat={<Frac n={<>−<X /> + 5</>} d={<><X /> − 1</>} />}
              marker={frag >= 4 ? (v) => v >= 0 : undefined}
              title="Fortegnsskjema for (−x + 5)/(x − 1)"
            />
            <Legende brudd />
            <p className="small muted">
              Teller og nevner får hver sin linje. Fortegnsreglene er de samme for deling som for ganging.
            </p>
          </div>
        ) : (
          <div className="panel muted small">Fortegnsskjemaet kommer i steg 3.</div>
        )}
        <StepButtons frag={frag} setFrag={setFrag} steps={RASJONAL_STEG} />
      </div>
    </div>
  </div>
);
