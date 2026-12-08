import React from 'react';
import { X } from '../../../../presentasjon/matte';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';

export const BEVIS_STEG = 4;

const A = () => <i className="v">a</i>;
const Q = ({ x }: { x: React.ReactNode }) => (
  <span className="nw">
    <i className="v">q</i>({x})
  </span>
);
const R = () => <i className="v">r</i>;

export const Bevis: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Hvorfor stemmer det?</div>
    <h2>Resten er P(a)</h2>
    <ol className="steps">
      <li>
        <span className="no">1</span>
        <div className="stack" style={{ gap: 4 }}>
          <p>Med tall: 30 : 7 = 4 og 2 i rest. Det betyr at</p>
          <p className="math">30 = 4 · 7 + 2</p>
        </div>
      </li>
      {frag >= 1 && (
        <li className="reveal">
          <span className="no">2</span>
          <div className="stack" style={{ gap: 4 }}>
            <p>
              Vi deler <span className="math nw">P(<X />)</span> på <span className="math nw">(<X /> − <A />)</span> og får
              kvotienten <span className="math nw"><Q x={<X />} /></span> og resten <R />. På samme måte er
            </p>
            <p className="math">
              P(<X />) = <Q x={<X />} /> · (<X /> − <A />) + <R />
            </p>
          </div>
        </li>
      )}
      {frag >= 2 && (
        <li className="reveal">
          <span className="no">3</span>
          <div className="stack" style={{ gap: 4 }}>
            <p>
              Dette gjelder for alle <X />. Vi setter inn <span className="math nw"><X /> = <A /></span>:
            </p>
            <p className="math">
              P(<A />) = <Q x={<A />} /> · (<A /> − <A />) + <R /> = <Q x={<A />} /> · 0 + <R /> = <R />
            </p>
          </div>
        </li>
      )}
      {frag >= 3 && (
        <li className="reveal">
          <span className="no">4</span>
          <div className="stack" style={{ gap: 4 }}>
            <p>
              Resten er altså alltid <span className="math nw">P(<A />)</span>. Hvis{' '}
              <span className="math nw">P(<A />) = 0</span>, er resten 0, og divisjonen går opp.
            </p>
          </div>
        </li>
      )}
    </ol>
    {frag >= 4 && (
      <div className="grid2 reveal">
        <div className="boxed">
          <span className="label">Resten</span>
          Når vi deler <span className="math nw">P(<X />)</span> på <span className="math nw">(<X /> − <A />)</span>, er
          resten <span className="math nw"><R /> = P(<A />)</span>.
        </div>
        <div className="boxed">
          <span className="label">Nullpunktsetningen</span>
          <span className="math nw">P(<A />) = 0</span> betyr at <span className="math nw">(<X /> − <A />)</span> er en
          faktor i <span className="math nw">P(<X />)</span>.
        </div>
      </div>
    )}
    <StepButtons frag={frag} setFrag={setFrag} steps={BEVIS_STEG} />
  </div>
);
