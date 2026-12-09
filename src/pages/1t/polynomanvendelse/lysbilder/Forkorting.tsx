import React from 'react';
import { Frac, X } from '../../../../presentasjon/matte';
import { P, Par, lin } from '../../polynomdivisjon/felles';

export const Forkorting: React.FC = () => (
  <div className="slide">
    <div className="kicker">Forkorte rasjonale uttrykk</div>
    <h2>Vi forkorter faktorer, ikke ledd</h2>
    <div className="grid2">
      <div className="panel stack" style={{ gap: 8 }}>
        <h3 className="right">Riktig</h3>
        <p className="math">
          <Frac n="24" d="16" /> = <Frac n="3 · 8" d="2 · 8" /> = <Frac n="3" d="2" />
        </p>
        <p className="math">
          <Frac n={<P p={[1, 0, -4]} />} d={<P p={lin(2)} />} /> ={' '}
          <Frac n={<><Par p={lin(-2)} /><span className="cancel"><Par p={lin(2)} /></span></>} d={<span className="cancel"><Par p={lin(2)} /></span>} /> ={' '}
          <P p={lin(-2)} />
        </p>
        <p className="small muted">Teller og nevner er skrevet som produkter, og vi stryker en felles faktor.</p>
      </div>
      <div className="panel stack" style={{ gap: 8 }}>
        <h3 className="wrong">Feil</h3>
        <p className="math">
          <Frac n="6 + 4" d="2 + 4" /> ≠ <Frac n="6" d="2" />
        </p>
        <p className="math">
          <Frac n={<P p={[1, 0, 9]} />} d={<P p={lin(-3)} />} /> ≠ <P p={lin(-3)} />
        </p>
        <p className="small muted">
          Her står det pluss, ikke gange. Sett inn <X /> = 1: venstre side blir 10/4, høyre side 4.
        </p>
      </div>
    </div>
    <div className="boxed">
      <span className="label">Felles nullpunkt gir felles faktor</span>
      Hvis både telleren og nevneren er 0 for <span className="math nw"><X /> = <i className="v">a</i></span>, har de
      begge faktoren <span className="math nw">(<X /> − <i className="v">a</i>)</span>. Det følger av nullpunktsetningen.
    </div>
    <ol className="small" style={{ margin: 0, paddingLeft: '1.3em' }}>
      <li>Finn nullpunktene til nevneren.</li>
      <li>Sjekk om telleren også er 0 der. Hvis ikke, kan uttrykket ikke forkortes.</li>
      <li>Divider telleren på den felles faktoren, og stryk den.</li>
      <li>
        Uttrykket er fortsatt ikke definert der nevneren var 0. Skriv det med: <span className="math nw"><X /> ≠ <i className="v">a</i></span>.
      </li>
    </ol>
  </div>
);
