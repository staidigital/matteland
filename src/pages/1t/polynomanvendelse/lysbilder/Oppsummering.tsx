import React from 'react';
import { X } from '../../../../presentasjon/matte';

const A = () => <i className="v">a</i>;

export const Oppsummering: React.FC = () => (
  <div className="slide">
    <div className="kicker">Oppsummering</div>
    <h2>Dette skal du kunne</h2>
    <div className="grid2">
      <div className="boxed">
        <span className="label">Løse en tredjegradslikning</span>
        <ol style={{ margin: 0, paddingLeft: '1.2em' }}>
          <li>Samle alt på én side, med 0 på den andre.</li>
          <li>Finn én løsning <A /> ved å prøve tall som går opp i konstantleddet.</li>
          <li>
            Divider på <span className="math nw">(<X /> − <A />)</span>.
          </li>
          <li>Løs andregradslikningen du får.</li>
        </ol>
      </div>
      <div className="boxed">
        <span className="label">Forkorte et rasjonalt uttrykk</span>
        <ol style={{ margin: 0, paddingLeft: '1.2em' }}>
          <li>Finn nullpunktene til nevneren.</li>
          <li>Er telleren også 0 der? Hvis ikke, kan det ikke forkortes.</li>
          <li>Divider telleren på den felles faktoren og stryk den.</li>
          <li>
            Skriv med <span className="math nw"><X /> ≠ <A /></span>.
          </li>
        </ol>
      </div>
    </div>
    <div className="panel small">
      <b>GeoGebra CAS:</b> <code>Løs(x^3 - 3x^2 = 4x - 12)</code> løser likningen, og <code>Faktoriser(…)</code> forkorter
      et rasjonalt uttrykk.
    </div>
  </div>
);
