import React from 'react';
import { X } from '../../../../presentasjon/matte';
import type { LysbildeProps } from '../../../../presentasjon/ui';
import { StepButtons } from '../../../../presentasjon/ui';
import { Div, P, Par } from '../felles';

export const FRA_TALL_STEG = 3;

export const FraTall: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Fra tall til polynomer</div>
    <h2>Dividend : divisor = kvotient</h2>
    <div className="grid2">
      <div className="panel stack" style={{ gap: 10 }}>
        <h3>Går opp</h3>
        <p className="math">84 : 4 = 21</p>
        <p>
          Det blir ingenting til overs. Vi kan skrive <span className="math nw">84 = 21 · 4</span>, så 4 er en{' '}
          <b>faktor</b> i 84.
        </p>
      </div>
      <div className="panel stack" style={{ gap: 10 }}>
        <h3>Med rest</h3>
        <p className="math">47 : 5 = 9 og 2 i rest</p>
        <p>
          Vi kan skrive <span className="math nw">47 = 9 · 5 + 2</span>. Resten er mindre enn divisoren, ellers kunne vi
          delt én gang til.
        </p>
      </div>
    </div>
    {frag >= 1 && (
      <div className="panel reveal">
        <p>
          Et <b>polynom</b> er et uttrykk med flere ledd, som{' '}
          <span className="math nw">
            <P p={[2, 0, -1, 5]} />
          </span>
          . Den høyeste potensen av <X /> er polynomets <b>grad</b>. Dette polynomet har grad 3.
        </p>
      </div>
    )}
    {frag >= 2 && (
      <div className="panel reveal stack" style={{ gap: 4 }}>
        <p>Polynomer kan også deles på hverandre:</p>
        <p className="math">
          <span className="mline">
            <P p={[1, 7, 12]} /> = <Par p={[1, 4]} /> · <Par p={[1, 3]} />
          </span>
          <span className="mline">
            ⇒ &nbsp;<Div p={[1, 7, 12]} d={[1, 3]} /> = <P p={[1, 4]} />
          </span>
        </p>
      </div>
    )}
    {frag >= 3 && (
      <div className="boxed reveal">
        <span className="label">Delelig</span>
        At et polynom <span className="math nw">P(<X />)</span> er delelig med{' '}
        <span className="math nw">
          (<X /> − <i className="v">a</i>)
        </span>{' '}
        betyr at{' '}
        <span className="math nw">
          (<X /> − <i className="v">a</i>)
        </span>{' '}
        er en faktor i <span className="math nw">P(<X />)</span>.
      </div>
    )}
    <StepButtons frag={frag} setFrag={setFrag} steps={FRA_TALL_STEG} />
  </div>
);
