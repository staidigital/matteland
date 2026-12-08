import React from 'react';
import { Utregning, type Trinn } from '../../../../presentasjon/ovelser';
import { type LysbildeProps, StepButtons } from '../../../../presentasjon/ui';
import { Div, Forklaring, LangDivisjon, type Pol, antallSteg } from '../felles';

type Props = LysbildeProps & {
  kicker: string;
  p: Pol;
  d: Pol;
  /** Tekst under overskriften */
  ingress?: React.ReactNode;
  /** Trinn som vises etter at divisjonen er ferdig */
  etter?: Trinn[];
};

/** Antall steg for et divisjonslysbilde med `etter` ekstra trinn til slutt */
export const divisjonsSteg = (p: Pol, d: Pol, etter = 0) => antallSteg(p, d) + etter;

/** Lysbilde der en polynomdivisjon bygges opp steg for steg med forklaring ved siden av */
export const DivisjonsLysbilde: React.FC<Props> = ({ kicker, p, d, ingress, etter = [], frag, setFrag }) => {
  const total = antallSteg(p, d);
  return (
    <div className="slide">
      <div className="kicker">{kicker}</div>
      <h2>
        <span className="math">
          <Div p={p} d={d} />
        </span>
      </h2>
      {ingress}
      <div className={'cols divcols' + (frag > total ? ' ferdig' : '')}>
        <LangDivisjon p={p} d={d} vis={Math.min(frag, total)} />
        <div className="stack">
          {frag > total ? (
            <Utregning trinn={etter} frag={frag} fra={total} />
          ) : (
            <div className="panel forklaring">
              <Forklaring p={p} d={d} steg={frag} />
            </div>
          )}
          <StepButtons frag={frag} setFrag={setFrag} steps={total + etter.length} />
        </div>
      </div>
    </div>
  );
};
