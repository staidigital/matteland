import React from 'react';
import { X } from '../../../../presentasjon/matte';
import { type Feil, FeilListe } from '../../../../presentasjon/ovelser';
import type { LysbildeProps } from '../../../../presentasjon/ui';
import { Innsatt, P, Par, lin } from '../felles';

const FEIL: Feil[] = [
  {
    t: 'Minus foran parentesen',
    oppsett: (
      <>
        <P p={[1, 4, 0]} /> − <Par p={[1, -2, 0]} />
      </>
    ),
    feil: (
      <>
        = 2<X />
      </>
    ),
    riktig: (
      <>
        = 4<X /> + 2<X /> = 6<X />
      </>
    ),
    hvorfor: (
      <>
        Minus foran parentesen snur fortegnet på alle leddene inni: −(−2<X />) = +2<X />.
      </>
    ),
  },
  {
    t: 'Et ledd mangler',
    oppsett: (
      <>
        <Par p={[1, 0, -4, 3]} /> : <Par p={lin(1)} />
      </>
    ),
    feil: (
      <>
        −4<X /> − (−<X />
        <sup>2</sup>)
      </>
    ),
    riktig: (
      <>
        <P p={[1, 0, -4, 3]} nuller />
      </>
    ),
    hvorfor: (
      <>
        Skriv 0<X />
        <sup>2</sup> for leddet som mangler. Da står ledd med samme grad under hverandre, og vi trekker aldri <X />
        <sup>2</sup> fra <X />.
      </>
    ),
  },
  {
    t: 'Feil tall inn',
    oppsett: (
      <>
        Går <Par p={[1, 2, 0, -3]} /> : <Par p={lin(-1)} /> opp?
      </>
    ),
    feil: <>P(1) = 0, så den går opp</>,
    riktig: (
      <>
        P(−1) = <Innsatt p={[1, 2, 0, -3]} a={-1} /> = −2
      </>
    ),
    hvorfor: (
      <>
        Vi setter inn tallet som gjør divisoren null. <X /> + 1 = 0 gir <X /> = −1. Siden P(−1) ≠ 0, går divisjonen ikke
        opp.
      </>
    ),
  },
];

export const FEIL_STEG = FEIL.length;

export const VanligeFeil: React.FC<LysbildeProps> = (p) => (
  <div className="slide">
    <div className="kicker">Vanlige feil</div>
    <h2>Hva er galt her?</h2>
    <FeilListe {...p} feil={FEIL} />
  </div>
);
