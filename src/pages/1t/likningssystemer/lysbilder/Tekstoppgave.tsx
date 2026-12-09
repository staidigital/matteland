import React from 'react';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { Sys } from '../felles';

export const TEKST_STEG = 4;

const X = () => <i className="v">x</i>;
const Y = () => <i className="v">y</i>;

export const Tekstoppgave: React.FC<LysbildeProps> = ({ frag, setFrag }) => (
  <div className="slide">
    <div className="kicker">Fra tekst til likningssystem</div>
    <h2>Kinobilletter</h2>
    <div className="panel">
      <p>
        En barnebillett koster 90 kr og en voksenbillett 140 kr. En kveld ble det solgt 120 billetter for til sammen
        13&nbsp;300 kr. Hvor mange barnebilletter og hvor mange voksenbilletter ble solgt?
      </p>
    </div>
    <ol className="steps">
      {frag >= 1 && (
        <li className="reveal">
          <span className="no">1</span>
          <p>
            <b>Hva er ukjent?</b> La <X /> være antall barnebilletter og <Y /> antall voksenbilletter.
          </p>
        </li>
      )}
      {frag >= 2 && (
        <li className="reveal">
          <span className="no">2</span>
          <div className="row" style={{ gap: 18 }}>
            <p>
              <b>Én likning per opplysning:</b> antall billetter og antall kroner.
            </p>
            <Sys
              l={[
                { v: <><X /> + <Y /></>, h: '120' },
                { v: <>90<X /> + 140<Y /></>, h: '13 300' },
              ]}
            />
          </div>
        </li>
      )}
      {frag >= 3 && (
        <li className="reveal">
          <span className="no">3</span>
          <div className="stack" style={{ gap: 4 }}>
            <p>
              <b>Løs.</b> Fra første likning er <span className="math nw"><Y /> = 120 − <X /></span>. Sett inn i den andre:
            </p>
            <p className="math">
              90<X /> + 140(120 − <X />) = 13 300 &nbsp;⇒&nbsp; −50<X /> = −3 500 &nbsp;⇒&nbsp;{' '}
              <span className="pen"><X /> = 70</span>, &nbsp;<span className="pen"><Y /> = 50</span>
            </p>
          </div>
        </li>
      )}
      {frag >= 4 && (
        <li className="reveal">
          <span className="no">4</span>
          <div className="stack" style={{ gap: 4 }}>
            <p>
              <b>Se tilbake.</b> 70 + 50 = 120 ✓ og 90 · 70 + 140 · 50 = 6 300 + 7 000 = 13 300 ✓
            </p>
            <div className="boxed inline">Det ble solgt 70 barnebilletter og 50 voksenbilletter.</div>
          </div>
        </li>
      )}
    </ol>
    <StepButtons frag={frag} setFrag={setFrag} steps={TEKST_STEG} />
  </div>
);
