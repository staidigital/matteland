import React from 'react';
import { X } from '../../../../presentasjon/matte';
import { P } from '../felles';

export const Fremgangsmate: React.FC = () => (
  <div className="slide">
    <div className="kicker">Fremgangsmåte</div>
    <h2>Del, gang, trekk fra. Gjenta.</h2>
    <div className="panel">
      <p>
        <b>Før vi starter:</b> Ordne leddene etter synkende grad. Mangler et ledd, skriver vi det med 0 foran, for eksempel{' '}
        <span className="math nw">
          <P p={[1, 0, -5, 2]} nuller />
        </span>
        .
      </p>
    </div>
    <div className="syklus">
      <div>
        <span className="verb">1 Del</span>
        <p>
          Del første ledd i dividenden på første ledd i divisoren. Svaret blir neste ledd i kvotienten.
        </p>
      </div>
      <div>
        <span className="verb">2 Gang</span>
        <p>Gang leddet du fant med hele divisoren, og skriv svaret under med minus foran parentesen.</p>
      </div>
      <div>
        <span className="verb">3 Trekk fra</span>
        <p>
          Trekk fra ledd for ledd. Det første leddet blir alltid borte. Hent ned neste ledd fra dividenden.
        </p>
      </div>
    </div>
    <div className="boxed">
      <span className="label">Når stopper vi?</span>
      Vi gjentar til det som står igjen, har lavere grad enn divisoren. Det er <b>resten</b>. Når vi deler på{' '}
      <span className="math nw">
        (<X /> − <i className="v">a</i>)
      </span>
      , er resten alltid et tall.
    </div>
    <p className="small muted">
      Kontroll: kvotient · divisor + rest skal bli dividenden. I GeoGebra CAS gir <code>Divisjon(dividend, divisor)</code>{' '}
      både kvotienten og resten.
    </p>
  </div>
);
