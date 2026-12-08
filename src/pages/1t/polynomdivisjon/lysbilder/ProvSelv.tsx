import React from 'react';
import { X } from '../../../../presentasjon/matte';
import { type ProvOppgave, ProvOppgaver } from '../../../../presentasjon/ovelser';
import type { LysbildeProps } from '../../../../presentasjon/ui';
import { Div, Innsatt, P, Svar, lin } from '../felles';

const OPPGAVER: ProvOppgave[] = [
  {
    sporsmal: (
      <>
        Utfør divisjonen{' '}
        <span className="math nw">
          <Div p={[1, -1, -12]} d={lin(4)} />
        </span>
        .
      </>
    ),
    svar: <Svar p={[1, -1, -12]} d={lin(4)} />,
  },
  {
    sporsmal: (
      <>
        Utfør divisjonen{' '}
        <span className="math nw">
          <Div p={[2, 5, -1]} d={lin(-3)} />
        </span>
        .
      </>
    ),
    svar: (
      <>
        <Svar p={[2, 5, -1]} d={lin(-3)} />
        <span className="mline small muted">Resten er 2.</span>
      </>
    ),
  },
  {
    sporsmal: (
      <>
        Er <span className="math nw">(<X /> − 2)</span> en faktor i{' '}
        <span className="math nw">
          <P p={[1, -3, 0, 4]} />
        </span>
        ? Ikke divider.
      </>
    ),
    svar: (
      <>
        <span className="mline">
          P(2) = <Innsatt p={[1, -3, 0, 4]} a={2} /> = 0
        </span>
        <span className="mline">Ja, divisjonen går opp.</span>
      </>
    ),
  },
  {
    sporsmal: (
      <>
        Finn resten når{' '}
        <span className="math nw">
          <P p={[1, 0, 2, -1]} />
        </span>{' '}
        deles på <span className="math nw">(<X /> + 1)</span>, uten å dividere.
      </>
    ),
    svar: (
      <>
        <span className="mline">
          P(−1) = <Innsatt p={[1, 0, 2, -1]} a={-1} /> = −4
        </span>
        <span className="mline">Resten er −4.</span>
      </>
    ),
  },
];

export const PROV_STEG = OPPGAVER.length;

export const ProvSelv: React.FC<LysbildeProps> = (p) => (
  <div className="slide">
    <div className="kicker">Prøv selv</div>
    <h2>Polynomdivisjon og nullpunktsetningen</h2>
    <ProvOppgaver {...p} oppgaver={OPPGAVER} />
  </div>
);
