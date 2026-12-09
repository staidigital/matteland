import React from 'react';
import { FunkGraf } from '../../../../presentasjon/FunkGraf';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { Fortegnsskjema, Legende, lin } from '../felles';

export const FORTEGN_STEG = 4;

const X = () => <i className="v">x</i>;

const FAKTORER = [
  lin(1, 1, <>(<X /> + 1)</>),
  lin(1, -3, <>(<X /> − 3)</>),
];

const TEKST: React.ReactNode[] = [
  <p key="0">
    Et produkt er positivt når faktorene har samme fortegn, og negativt når de har ulikt fortegn. Vi lager en linje for hver
    faktor.
  </p>,
  <p key="1">
    <span className="math nw">(<X /> + 1)</span> er 0 når <X /> = −1, negativ til venstre for −1 og positiv til høyre.
  </p>,
  <p key="2">
    <span className="math nw">(<X /> − 3)</span> er 0 når <X /> = 3, negativ til venstre og positiv til høyre.
  </p>,
  <div key="3" className="stack" style={{ gap: 4 }}>
    <p>Gang fortegnene i hvert område:</p>
    <p className="math">− · − = + &nbsp;&nbsp; + · − = − &nbsp;&nbsp; + · + = +</p>
    <p className="small muted">I nullpunktene er en av faktorene 0, så produktet er 0.</p>
  </div>,
];

export const Fortegnslinjer: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Fortegnslinjer</div>
    <h2>
      Når er{' '}
      <span className="math nw">
        (<X /> + 1)(<X /> − 3)
      </span>{' '}
      positiv?
    </h2>
    <div className="cols ucols">
      <div className="stack">
        <Fortegnsskjema
          faktorer={FAKTORER}
          resultat={
            <>
              (<X /> + 1)(<X /> − 3)
            </>
          }
          vis={frag}
          title="Fortegnsskjema for (x + 1)(x − 3)"
        />
        <Legende />
        <div className="panel">{TEKST[Math.min(frag, 3)]}</div>
        <StepButtons frag={frag} setFrag={setFrag} steps={FORTEGN_STEG} />
      </div>
      <div className="stack">
        {frag >= 4 ? (
          <div className="reveal stack" style={{ gap: 6 }}>
            <FunkGraf
              kurver={[{ f: (x) => (x + 1) * (x - 3), farge: 'c1' }]}
              punkter={[
                { x: -1, y: 0, farge: 'pen' },
                { x: 3, y: 0, farge: 'pen' },
              ]}
              xmin={-4}
              xmax={6}
              ymin={-6}
              ymax={8}
              h={380}
              title="Grafen til (x + 1)(x − 3) ligger over x-aksen når x < −1 og når x > 3"
            />
            <p className="small">
              Grafen ligger over <X />-aksen der produktlinja er heltrukket, og under der den er stiplet.
            </p>
          </div>
        ) : (
          <div className="panel muted small">Grafen kommer i siste steg.</div>
        )}
      </div>
    </div>
  </div>
);
