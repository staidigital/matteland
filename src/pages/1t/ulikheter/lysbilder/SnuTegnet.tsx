import React, { useState } from 'react';
import { dec } from '../../../../presentasjon/matte';
import { Slider } from '../../../../presentasjon/ui';

const A = 2;
const B = 5;

/** Tallinje fra −20 til 20 med to punkter */
const ToPunkter: React.FC<{ a: number; b: number }> = ({ a, b }) => {
  const W = 640;
  const sx = (x: number) => 20 + ((x + 20) / 40) * (W - 40);
  return (
    <svg viewBox={`0 0 ${W} 80`} role="img" aria-label={`Tallene ${a} og ${b} på tallinja`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <line className="tl-akse" x1={6} x2={W - 6} y1={40} y2={40} />
      {[-20, -15, -10, -5, 0, 5, 10, 15, 20].map((t) => (
        <g key={t}>
          <line className="tl-akse" x1={sx(t)} x2={sx(t)} y1={35} y2={45} />
          <text className="tl-tall" x={sx(t)} y={66} textAnchor="middle">
            {dec(t)}
          </text>
        </g>
      ))}
      <circle cx={sx(a)} cy={40} r={8} fill="var(--r1)" />
      <text x={sx(a)} y={22} textAnchor="middle" style={{ fill: 'var(--r1)', font: '700 16px var(--f-math)' }}>
        {dec(a)}
      </text>
      <circle cx={sx(b)} cy={40} r={8} fill="var(--r2)" />
      <text x={sx(b)} y={22} textAnchor="middle" style={{ fill: 'var(--r2)', font: '700 16px var(--f-math)' }}>
        {dec(b)}
      </text>
    </svg>
  );
};

export const SnuTegnet: React.FC = () => {
  const [k, setK] = useState(3);
  const a = A * k;
  const b = B * k;
  const tegn = a < b ? '<' : a > b ? '>' : '=';
  const par = (n: number) => (n < 0 ? `(${dec(n)})` : dec(n));
  return (
    <div className="slide">
      <div className="kicker">Den viktige forskjellen</div>
      <h2>Ganger vi med et negativt tall, snur tegnet</h2>
      <p>
        Vi vet at <span className="math nw"><span className="c1">2</span> &lt; <span className="c2">5</span></span>. Hva skjer
        når vi ganger begge tallene med det samme tallet <i className="v">k</i>?
      </p>
      <Slider id="snu-k" label={<i className="v">k</i>} value={k} min={-4} max={4} step={1} onChange={setK} />
      <p className="math big" role="status" style={{ textAlign: 'center' }}>
        <span className="c1">2 · {par(k)}</span> = {dec(a)} &nbsp;
        <span className="pen">{tegn}</span>&nbsp; {dec(b)} = <span className="c2">5 · {par(k)}</span>
      </p>
      <ToPunkter a={a} b={b} />
      <div className="grid2">
        <div className="panel">
          <p>
            Å gange med −1 speiler tallene om 0 på tallinja. Da bytter de plass: det som var lengst til venstre, havner lengst
            til høyre.
          </p>
        </div>
        <div className="boxed">
          <span className="label">Regel</span>
          Ganger eller deler vi begge sider av en ulikhet med et <b>negativt</b> tall, må vi <b>snu ulikhetstegnet</b>. Alt
          annet gjør vi som med likninger.
        </div>
      </div>
    </div>
  );
};
