import React from 'react';
import { Frac, X } from '../../../../presentasjon/matte';
import type { Trinn } from '../../../../presentasjon/ovelser';
import type { LysbildeProps } from '../../../../presentasjon/ui';
import { P, Par, lin } from '../felles';
import { DivisjonsLysbilde, divisjonsSteg } from './DivisjonsLysbilde';

/* ---------- 1: andregrad som går opp ---------- */

const P1 = [1, 2, -15];
const D1 = lin(3);
const ETTER1: Trinn[] = [
  {
    m: (
      <>
        <Par p={[1, 5]} /> · <Par p={D1} /> = <X />
        <sup>2</sup> − 3<X /> + 5<X /> − 15 = <P p={P1} /> <span className="right">✓</span>
      </>
    ),
    t: 'Kontroll: kvotient · divisor skal gi dividenden når resten er 0.',
  },
];
export const EKS1_STEG = divisjonsSteg(P1, D1, ETTER1.length);

export const EksempelOpp: React.FC<LysbildeProps> = (p) => (
  <DivisjonsLysbilde {...p} kicker="Eksempel 1 · Går opp" p={P1} d={D1} etter={ETTER1} />
);

/* ---------- 2: tredjegrad, så faktorisering ---------- */

const P2 = [2, 1, -13, 6];
const D2 = lin(-3);
const ETTER2: Trinn[] = [
  {
    m: (
      <>
        <P p={[2, -5, 2]} /> = 0 &nbsp;gir&nbsp; <X /> = 2 eller <X /> = <Frac n="1" d="2" />
      </>
    ),
    t: 'Kvotienten er et andregradsuttrykk. Vi finner nullpunktene med abc-formelen.',
  },
  {
    m: (
      <>
        <P p={[2, -5, 2]} /> = <Par p={[1, -2]} />
        <Par p={[2, -1]} />
      </>
    ),
    t: (
      <>
        Nullpunktsfaktorisering gir 2(<X /> − 2)(<X /> − ½). Vi ganger 2 inn i den siste parentesen.
      </>
    ),
  },
  {
    m: (
      <span className="boxed inline nw">
        <P p={P2} /> = <Par p={D2} />
        <Par p={[1, -2]} />
        <Par p={[2, -1]} />
      </span>
    ),
    t: 'Et produkt av lineære faktorer.',
  },
];
export const EKS2_STEG = divisjonsSteg(P2, D2, ETTER2.length);

export const EksempelTredje: React.FC<LysbildeProps> = (p) => (
  <DivisjonsLysbilde
    {...p}
    kicker="Eksempel 2 · Tredjegrad"
    p={P2}
    d={D2}
    etter={ETTER2}
    ingress={
      <p className="muted">
        Vi vet at <span className="math nw">(<X /> + 3)</span> er en faktor. Divider, og faktoriser polynomet i lineære
        faktorer.
      </p>
    }
  />
);

/* ---------- 3: med rest ---------- */

const P3 = [1, 3, -7];
const D3 = lin(2);
const ETTER3: Trinn[] = [
  {
    m: (
      <span className="boxed inline">
        <P p={P3} /> = <Par p={[1, 5]} /> · <Par p={D3} /> + 3
      </span>
    ),
    t: 'Samme sammenheng som 47 = 9 · 5 + 2: dividend = kvotient · divisor + rest.',
  },
  {
    m: (
      <>
        <X />
        <sup>2</sup> + 3<X /> − 10 + 3 = <P p={P3} /> <span className="right">✓</span>
      </>
    ),
    t: 'Kontroll: gang ut og legg til resten.',
  },
];
export const EKS3_STEG = divisjonsSteg(P3, D3, ETTER3.length);

export const EksempelRest: React.FC<LysbildeProps> = (p) => (
  <DivisjonsLysbilde
    {...p}
    kicker="Eksempel 3 · Med rest"
    p={P3}
    d={D3}
    etter={ETTER3}
    ingress={<p className="muted">Divisjonen går ikke alltid opp. Da får vi en rest.</p>}
  />
);

/* ---------- 4: ledd som mangler ---------- */

const P4 = [1, 0, -10, 5];
const D4 = lin(-3);
export const EKS4_STEG = divisjonsSteg(P4, D4);

export const EksempelNuller: React.FC<LysbildeProps> = (p) => (
  <DivisjonsLysbilde
    {...p}
    kicker="Eksempel 4 · Et ledd mangler"
    p={P4}
    d={D4}
    ingress={
      <p className="muted">
        Polynomet har ikke noe <X />
        <sup>2</sup>-ledd. Vi skriver <span className="math nw">0<X /><sup>2</sup></span>, så ledd med samme grad havner under
        hverandre.
      </p>
    }
  />
);
