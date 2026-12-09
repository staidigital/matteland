import React from 'react';

export const Oppsummering: React.FC = () => (
  <div className="slide">
    <div className="kicker">Oppsummering</div>
    <h2>Dette skal du kunne</h2>
    <div className="grid3">
      <div className="boxed">
        <span className="label">Første grad</span>
        Løs som en likning. Ganger eller deler du med et <b>negativt</b> tall, <b>snur</b> ulikhetstegnet.
      </div>
      <div className="boxed">
        <span className="label">Høyere grad</span>
        <ol style={{ margin: 0, paddingLeft: '1.2em' }}>
          <li>Få 0 på én side.</li>
          <li>Faktoriser.</li>
          <li>Lag fortegnslinjer.</li>
          <li>Les av svaret.</li>
        </ol>
      </div>
      <div className="boxed">
        <span className="label">Rasjonale</span>
        Få 0 på én side og alt på én brøkstrek. Ikke gang med nevneren. Bruddpunktet er <b>aldri</b> med.
      </div>
    </div>
    <div className="tablewrap">
      <table className="cases">
        <thead>
          <tr>
            <th>Skrivemåte</th>
            <th>Betyr</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="math">[2 , 5]</td>
            <td>fra og med 2 til og med 5 (endepunktene er med)</td>
          </tr>
          <tr>
            <td className="math">⟨2 , 5⟩</td>
            <td>mellom 2 og 5 (endepunktene er ikke med)</td>
          </tr>
          <tr>
            <td className="math">⟨← , 1] ∪ ⟨4 , →⟩</td>
            <td>til og med 1, eller større enn 4</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p className="small muted">
      I GeoGebra CAS skriver vi ulikheten og trykker <b>Løs</b>. Svaret kommer som for eksempel{' '}
      <code>{'{x ≤ 1, x > 4}'}</code>, som betyr det samme som unionen over.
    </p>
  </div>
);
