import React from 'react';
import { Frac, X } from '../../../../presentasjon/matte';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { Innsatt, LangDivisjon, P, Par, lin, verdi } from '../../polynomdivisjon/felles';

const TELLER = [2, -5, -4, 3];
const IKKE = [1, 0, 2, -5];

export const FORKORT_STEG = 5;

export const EksempelForkort: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Eksempel · Forkorting</div>
    <h2>
      Forkort{' '}
      <span className="math nw">
        <Frac n={<P p={TELLER} />} d={<P p={lin(3)} />} />
      </span>{' '}
      hvis det er mulig
    </h2>
    <div className="cols divcols faktor">
      <ol className="steps">
        {frag >= 1 && (
          <li className="reveal">
            <span className="no">1</span>
            <p>
              Nevneren er 0 for <span className="math nw"><X /> = 3</span>.
            </p>
          </li>
        )}
        {frag >= 2 && (
          <li className="reveal">
            <span className="no">2</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Er telleren også 0 der?</p>
              <p className="math">
                P(3) = <Innsatt p={TELLER} a={3} /> = <span className="pen">0</span>
              </p>
              <p className="small muted">
                Ja. Da er <span className="math nw">(<X /> − 3)</span> en faktor i telleren.
              </p>
            </div>
          </li>
        )}
        {frag >= 3 && (
          <li className="reveal">
            <span className="no">3</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Divider telleren på faktoren:</p>
              <p className="math">
                <P p={TELLER} /> = <Par p={[2, 1, -1]} />
                <Par p={lin(3)} />
              </p>
            </div>
          </li>
        )}
        {frag >= 4 && (
          <li className="reveal">
            <span className="no">4</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Stryk den felles faktoren:</p>
              <p className="math">
                <Frac
                  n={<><Par p={[2, 1, -1]} /><span className="cancel"><Par p={lin(3)} /></span></>}
                  d={<span className="cancel"><Par p={lin(3)} /></span>}
                />{' '}
                = <span className="boxed inline nw"><P p={[2, 1, -1]} />, &nbsp;<X /> ≠ 3</span>
              </p>
            </div>
          </li>
        )}
        {frag === 0 && <p className="muted">Følg de fire stegene fra forrige lysbilde.</p>}
      </ol>
      <div className="stack">
        {frag >= 3 && frag < 5 && (
          <div className="reveal">
            <LangDivisjon p={TELLER} d={lin(3)} />
          </div>
        )}
        {frag < 3 && <div className="panel muted small">Divisjonen kommer her i steg 3.</div>}
        {frag >= 5 && (
          <div className="panel reveal stack" style={{ gap: 6 }}>
            <h3>Når det ikke går</h3>
            <p>
              Kan{' '}
              <span className="math nw">
                <Frac n={<P p={IKKE} />} d={<P p={lin(1)} />} />
              </span>{' '}
              forkortes?
            </p>
            <p className="math">
              P(1) = <Innsatt p={IKKE} a={1} /> = <span className="pen">{String(verdi(IKKE, 1)).replace('-', '−')}</span>
            </p>
            <p className="small muted">
              Telleren er ikke 0 for <X /> = 1, så <span className="math nw">(<X /> − 1)</span> er ingen faktor i
              telleren. Uttrykket kan ikke forkortes.
            </p>
          </div>
        )}
        <StepButtons frag={frag} setFrag={setFrag} steps={FORKORT_STEG} />
      </div>
    </div>
  </div>
);
