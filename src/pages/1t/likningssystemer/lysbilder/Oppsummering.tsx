import React from 'react';

export const Oppsummering: React.FC = () => (
  <div className="slide">
    <div className="kicker">Oppsummering</div>
    <h2>Dette skal du kunne</h2>
    <div className="grid3">
      <div className="boxed">
        <span className="label">Grafisk</span>
        Tegn begge likningene. Skjæringspunktet <span className="math nw">(x , y)</span> er løsningen.
      </div>
      <div className="boxed">
        <span className="label">Innsettingsmetoden</span>
        Få én variabel alene, sett uttrykket inn i den andre likningen og løs. Best når en variabel står uten tall foran seg.
      </div>
      <div className="boxed">
        <span className="label">Addisjonsmetoden</span>
        Gang likningene så én variabel får motsatte tall foran seg, og legg sammen. Best når innsetting gir brøker.
      </div>
    </div>
    <div className="tablewrap">
      <table className="cases">
        <thead>
          <tr>
            <th>Antall løsninger</th>
            <th>Grafen</th>
            <th>Når vi regner</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Én</td>
            <td>Linjene krysser</td>
            <td>Vi finner én verdi for x og én for y</td>
          </tr>
          <tr>
            <td>Ingen</td>
            <td>Parallelle linjer</td>
            <td className="math">0 = 5 (aldri sant)</td>
          </tr>
          <tr>
            <td>Uendelig mange</td>
            <td>Samme linje</td>
            <td className="math">0 = 0 (alltid sant)</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p className="small muted">
      Er en av likningene ikke lineær (for eksempel en parabel), bruker vi innsetting og kan få flere løsninger. I GeoGebra CAS
      skriver vi likningene på hver sin linje, merker begge og trykker <b>Løs</b>.
    </p>
  </div>
);
