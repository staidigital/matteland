import React from 'react';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { Fortegnsskjema, Legende, lin } from '../felles';

export const TREDJEGRAD_STEG = 4;

const X = () => <i className="v">x</i>;

const FAKTORER = [
  lin(1, 2, <>(<X /> + 2)</>),
  lin(1, 0, <X />),
  lin(1, -3, <>(<X /> − 3)</>),
];

export const Tredjegrad: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Flere faktorer</div>
    <h2>
      Løs{' '}
      <span className="math nw">
        <X />
        <sup>3</sup> − <X />
        <sup>2</sup> ≥ 6<X />
      </span>
    </h2>
    <div className="cols ucols">
      <ol className="steps">
        {frag === 0 && <p className="muted">Samme fremgangsmåte, bare med tre faktorer.</p>}
        {frag >= 1 && (
          <li className="reveal">
            <span className="no">1</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>
                0 på høyre side, og sett <X /> utenfor parentes:
              </p>
              <p className="math">
                <X />
                <sup>3</sup> − <X />
                <sup>2</sup> − 6<X /> ≥ 0 &nbsp;⇒&nbsp; <X />(<X />
                <sup>2</sup> − <X /> − 6) ≥ 0
              </p>
              <p className="small muted">
                Ikke del på <X />! Vi vet ikke om <X /> er positiv eller negativ, og vi mister løsningen <X /> = 0.
              </p>
            </div>
          </li>
        )}
        {frag >= 2 && (
          <li className="reveal">
            <span className="no">2</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Faktoriser andregradsuttrykket:</p>
              <p className="math">
                (<X /> + 2) · <X /> · (<X /> − 3) ≥ 0
              </p>
              <p className="small muted">Uten felles faktor finner vi et nullpunkt ved prøving og bruker polynomdivisjon.</p>
            </div>
          </li>
        )}
        {frag >= 4 && (
          <li className="reveal">
            <span className="no">3</span>
            <div className="stack" style={{ gap: 6 }}>
              <p>
                Vi vil ha <b>positiv eller 0</b>:
              </p>
              <div className="boxed math inline">
                <X /> ∈ [−2 , 0] ∪ [3 , →⟩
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
                  <X />(<X /> + 2)(<X /> − 3)
                </>
              }
              marker={frag >= 4 ? (v) => v >= 0 : undefined}
              title="Fortegnsskjema for x(x + 2)(x − 3)"
            />
            <Legende />
            <p className="small muted">
              Tell negative faktorer: et partall gir positivt produkt, et oddetall gir negativt.
            </p>
          </div>
        ) : (
          <div className="panel muted small">Fortegnsskjemaet kommer i steg 3.</div>
        )}
        <StepButtons frag={frag} setFrag={setFrag} steps={TREDJEGRAD_STEG} />
      </div>
    </div>
  </div>
);
