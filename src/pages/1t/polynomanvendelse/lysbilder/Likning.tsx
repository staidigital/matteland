import React from 'react';
import { FunkGraf } from '../../../../presentasjon/FunkGraf';
import { X } from '../../../../presentasjon/matte';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { Innsatt, LangDivisjon, P, Par, lin, verdi } from '../../polynomdivisjon/felles';

const POL = [1, -3, -4, 12];

export const LIKNING_STEG = 5;

export const Likning: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Løse likninger av tredje grad</div>
    <h2>
      Løs{' '}
      <span className="math nw">
        <P p={[1, -3, 0, 0]} /> = <P p={[4, -12]} />
      </span>
    </h2>
    <div className="cols divcols faktor">
      <ol className="steps">
        {frag >= 1 && (
          <li className="reveal">
            <span className="no">1</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Samle alt på én side, så det står 0 på den andre:</p>
              <p className="math">
                <P p={POL} /> = 0
              </p>
            </div>
          </li>
        )}
        {frag >= 2 && (
          <li className="reveal">
            <span className="no">2</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Finn én løsning ved å prøve tall som går opp i 12:</p>
              <p className="math">
                <span className="mline">
                  P(1) = <Innsatt p={POL} a={1} /> = {verdi(POL, 1)}
                </span>
                <span className="mline">
                  P(2) = <Innsatt p={POL} a={2} /> = <span className="pen">0</span>
                </span>
              </p>
              <p className="small muted">
                Altså er <span className="math nw">(<X /> − 2)</span> en faktor.
              </p>
            </div>
          </li>
        )}
        {frag >= 3 && (
          <li className="reveal">
            <span className="no">3</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Divider, og faktoriser andregradsuttrykket som kommer ut:</p>
              <p className="math">
                <span className="mline">
                  <P p={POL} /> = <Par p={lin(2)} />
                  <Par p={[1, -1, -6]} />
                </span>
                <span className="mline">
                  <span style={{ visibility: 'hidden' }}>
                    <P p={POL} />
                  </span>{' '}
                  = <Par p={lin(2)} />
                  <Par p={lin(3)} />
                  <Par p={lin(-2)} />
                </span>
              </p>
            </div>
          </li>
        )}
        {frag >= 4 && (
          <li className="reveal">
            <span className="no">4</span>
            <div className="stack" style={{ gap: 4 }}>
              <p>Et produkt er null når en av faktorene er null (produktregelen):</p>
              <div className="boxed math inline">
                <X /> = −2 &nbsp; eller &nbsp; <X /> = 2 &nbsp; eller &nbsp; <X /> = 3
              </div>
            </div>
          </li>
        )}
        {frag === 0 && (
          <p className="muted">
            Vi kan ikke bruke abc-formelen. Men hvis vi finner én faktor, blir resten en andregradslikning.
          </p>
        )}
      </ol>
      <div className="stack">
        {frag >= 5 ? (
          <div className="reveal stack" style={{ gap: 8 }}>
            <FunkGraf
              kurver={[{ f: (x) => verdi(POL, x) }]}
              punkter={[-2, 2, 3].map((x) => ({ x, y: 0, farge: 'pen' }))}
              xmin={-4}
              xmax={5}
              ymin={-12}
              ymax={16}
              ysteg={2}
              yetikett={4}
              h={340}
              title="Grafen til x³ − 3x² − 4x + 12 krysser x-aksen i −2, 2 og 3"
            />
            <p className="small">
              Løsningene er nullpunktene til{' '}
              <span className="math nw">
                <i className="v">f</i>(<X />) = <P p={POL} />
              </span>
              . En tredjegradsfunksjon kan ha opptil tre.
            </p>
          </div>
        ) : frag >= 3 ? (
          <div className="reveal">
            <LangDivisjon p={POL} d={lin(2)} />
          </div>
        ) : (
          <div className="panel muted small">Divisjonen kommer her i steg 3.</div>
        )}
        <StepButtons frag={frag} setFrag={setFrag} steps={LIKNING_STEG} />
      </div>
    </div>
  </div>
);
