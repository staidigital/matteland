import React from 'react';
import { Frac } from '../../../../presentasjon/matte';
import { P, lin } from '../../polynomdivisjon/felles';

export const Tittel: React.FC = () => (
  <div className="slide">
    <div className="kicker">Matematikk 1T · Algebra</div>
    <h1>Anvendelse av polynom&shy;divisjon</h1>
    <p className="lede">
      Med polynomdivisjon kan vi løse oppgaver vi ikke har klart før. Her er to av dem.
    </p>
    <div className="grid2">
      <div className="panel stack" style={{ gap: 10 }}>
        <h3>Løs likningen</h3>
        <p className="math">
          <P p={[1, -3, 0, 0]} /> = <P p={[4, -12]} />
        </p>
        <p className="small muted">En tredjegradslikning. abc-formelen virker bare for andregrad.</p>
      </div>
      <div className="panel stack" style={{ gap: 10 }}>
        <h3>Forkort uttrykket</h3>
        <p className="math">
          <Frac n={<P p={[2, -5, -4, 3]} />} d={<P p={lin(3)} />} />
        </p>
        <p className="small muted">Et rasjonalt uttrykk: en brøk med polynomer i teller og nevner.</p>
      </div>
    </div>
    <div className="boxed">
      <span className="label">Felles idé</span>
      Finn en faktor ved hjelp av nullpunktsetningen, og divider den ut. Da blir resten av uttrykket enklere.
    </div>
    <p className="hintline">
      Bla med <kbd>→</kbd> og <kbd>←</kbd> eller mellomrom. Trykk <kbd>?</kbd> for alle tastene.
    </p>
  </div>
);
