import React from 'react';
import { Div, LangDivisjon, Svar, lin } from '../felles';

const P = [1, 4, 1, -6];
const D = lin(-2);

export const Tittel: React.FC = () => (
  <div className="slide">
    <div className="kicker">Matematikk 1T · Algebra</div>
    <h1>Polynom&shy;divisjon</h1>
    <p className="lede">
      Vi deler et polynom på et annet, akkurat slik vi deler tall for hånd. Noen ganger går det opp, andre ganger blir det
      en rest.
    </p>
    <div className="cols wide-left">
      <LangDivisjon p={P} d={D} />
      <div className="stack">
        <div className="boxed math">
          <Div p={P} d={D} /> = <Svar p={P} d={D} />
        </div>
        <p>
          Tre ting gjentas hele veien: <b>del</b>, <b>gang</b> og <b>trekk fra</b>. Til slutt sier resten om divisjonen går
          opp.
        </p>
        <p>
          Med <b>nullpunktsetningen</b> kan vi finne ut om den går opp uten å regne divisjonen i det hele tatt.
        </p>
        <p className="hintline">
          Bla med <kbd>→</kbd> og <kbd>←</kbd> eller mellomrom. Trykk <kbd>?</kbd> for alle tastene.
        </p>
      </div>
    </div>
  </div>
);
