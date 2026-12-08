import React from 'react';
import { X } from '../../../../presentasjon/matte';
import { LangDivisjon, lin } from '../felles';

const A = () => <i className="v">a</i>;

export const Oppsummering: React.FC = () => (
  <div className="slide">
    <div className="kicker">Oppsummering</div>
    <h2>Dette skal du kunne</h2>
    <div className="cols wide-left">
      <div className="stack">
        <div className="boxed">
          <span className="label">Polynomdivisjon</span>
          <ol style={{ margin: 0, paddingLeft: '1.2em' }}>
            <li>Ordne leddene og skriv 0 for ledd som mangler.</li>
            <li>
              <b>Del</b> første ledd på første ledd.
            </li>
            <li>
              <b>Gang</b> svaret med hele divisoren.
            </li>
            <li>
              <b>Trekk fra</b> og hent ned neste ledd. Gjenta.
            </li>
          </ol>
        </div>
        <div className="boxed">
          <span className="label">Rest</span>
          <span className="math nw">
            P(<X />) = <i className="v">q</i>(<X />) · (<X /> − <A />) + <i className="v">r</i>
          </span>
          <p className="small">
            Resten er <span className="math nw"><i className="v">r</i> = P(<A />)</span>.
          </p>
        </div>
        <div className="boxed">
          <span className="label">Nullpunktsetningen</span>
          Hvis <span className="math nw">P(<A />) = 0</span>, går{' '}
          <span className="math nw">
            P(<X />) : (<X /> − <A />)
          </span>{' '}
          opp, og <span className="math nw">(<X /> − <A />)</span> er en faktor.
        </div>
      </div>
      <div className="stack">
        <LangDivisjon p={[1, 3, -7]} d={lin(2)} />
        <div className="panel small">
          <b>GeoGebra CAS</b>
          <p>
            <code>Divisjon(x^2 + 3x - 7, x - 2)</code> gir <code>{'{x + 5, 3}'}</code>, altså kvotienten og resten.
          </p>
          <p>
            <code>Faktoriser(…)</code> skriver polynomet som et produkt av faktorer.
          </p>
        </div>
      </div>
    </div>
  </div>
);
