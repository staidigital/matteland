import React from 'react';
import { X } from '../../../../presentasjon/matte';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { Innsatt, LangDivisjon, P, Par, lin } from '../felles';

const POL = [1, -2, -5, 6];

export const FAKTOR_STEG = 4;

export const EksempelFaktor: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Eksempel 5 · Bruk nullpunktsetningen</div>
    <h2>
      Faktoriser{' '}
      <span className="math nw">
        P(<X />) = <P p={POL} />
      </span>
    </h2>
    <div className="cols divcols faktor">
      <ol className="steps">
        {frag >= 1 && (
          <li className="reveal">
            <span className="no">1</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>
                Finn et nullpunkt ved å prøve. Heltallige nullpunkter må gå opp i konstantleddet 6, så vi prøver ±1, ±2,
                ±3 og ±6:
              </p>
              <p className="math">
                P(1) = <Innsatt p={POL} a={1} /> = <span className="pen">0</span>
              </p>
              <p className="small muted">
                Nullpunktsetningen: <span className="math nw">(<X /> − 1)</span> er en faktor.
              </p>
            </div>
          </li>
        )}
        {frag >= 2 && (
          <li className="reveal">
            <span className="no">2</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Divider på faktoren vi fant:</p>
              <p className="math">
                <Par p={POL} /> : <Par p={lin(1)} /> = <P p={[1, -1, -6]} />
              </p>
            </div>
          </li>
        )}
        {frag >= 3 && (
          <li className="reveal">
            <span className="no">3</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Faktoriser kvotienten. To tall med sum −1 og produkt −6 er −3 og 2:</p>
              <p className="math">
                <P p={[1, -1, -6]} /> = <Par p={lin(3)} />
                <Par p={lin(-2)} />
              </p>
            </div>
          </li>
        )}
        {frag >= 4 && (
          <li className="reveal">
            <span className="no">4</span>
            <div className="stack" style={{ gap: 4 }}>
              <div className="boxed math inline">
                <P p={POL} /> = <Par p={lin(1)} />
                <Par p={lin(3)} />
                <Par p={lin(-2)} />
              </div>
              <p className="small muted">
                Kontroll i GeoGebra CAS: <code>Faktoriser(x^3 - 2x^2 - 5x + 6)</code>
              </p>
            </div>
          </li>
        )}
        {frag === 0 && (
          <p className="muted">
            Vi vet ingen faktor på forhånd. Hvordan kan vi finne en, uten å prøve å dele på alt mulig?
          </p>
        )}
      </ol>
      <div className="stack">
        {frag >= 2 ? (
          <div className="reveal">
            <LangDivisjon p={POL} d={lin(1)} />
          </div>
        ) : (
          <div className="panel muted small">Divisjonen kommer her i steg 2.</div>
        )}
        <StepButtons frag={frag} setFrag={setFrag} steps={FAKTOR_STEG} />
      </div>
    </div>
  </div>
);
