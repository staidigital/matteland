import { useEffect, type CSSProperties } from 'react'
import kart from './kart.json'
import type { Effekt, Klan, Omradestatus } from './useRunde.ts'

export const OMRADER = kart.omrader
export type Omrade = (typeof OMRADER)[number]

/** Deler et navn i to linjer, så det får plass inne i området. */
function linjer(navn: string) {
  const ord = navn.split(' ')
  if (ord.length === 1) return [navn]
  const midten = Math.ceil(ord.length / 2)
  return [ord.slice(0, midten).join(' '), ord.slice(midten).join(' ')]
}

type Props = {
  omrader: Record<string, Omradestatus>
  klaner: Klan[]
  valgt: string | null
  angripbare: Set<string>
  onVelg: (id: string) => void
  missilforsvar: string[]
  /** Områdene som kan velges mens spilleren sikter med noe fra butikken. Ellers `null`. */
  mal: Set<string> | null
  effekter: Effekt[]
  onEffektFerdig: (id: string) => void
  /** Klanene som er rammet av en storm akkurat nå. Områdene deres får en sky. */
  stormKlaner?: Set<string>
}

/** Fjerner animasjonen fra lista når den har spilt ferdig. */
function useFerdig(id: string, onFerdig: (id: string) => void, millisekunder = 2400) {
  useEffect(() => {
    const tidtaker = setTimeout(() => onFerdig(id), millisekunder)
    return () => clearTimeout(tidtaker)
  }, [id, onFerdig, millisekunder])
}

/** En nuke som faller ned over et område, og enten treffer eller blir skutt ned på veien. */
function NukeEffekt({ effekt, onFerdig }: { effekt: Effekt; onFerdig: (id: string) => void }) {
  const omrade = OMRADER.find((o) => o.id === effekt.region_id)
  useFerdig(effekt.id, onFerdig)

  if (!omrade) return null
  const avskutt = effekt.effect === 'nuke_intercepted'
  // Så høyt over området at eksplosjonen synes, men aldri over kanten av kartet
  const hoyde = avskutt ? Math.min(90, omrade.y - 30) : 0
  const bane = { '--start': `${-omrade.y - 60}px`, '--slutt': `${-hoyde}px`, '--hoyde': `${-hoyde}px` } as CSSProperties

  return (
    <g className="moc-nuke" transform={`translate(${omrade.x} ${omrade.y})`} style={bane}>
      <path className="moc-rakett" d="M0 0 L-6 -12 L-6 -32 L-13 -42 L-5 -40 L0 -50 L5 -40 L13 -42 L6 -32 L6 -12 Z" />
      {avskutt ? (
        <>
          <circle className="moc-motrakett" r={5} />
          <g transform={`translate(0 ${-hoyde})`}>
            <circle className="moc-blink moc-blink-liten" r={45} />
            <text className="moc-nuke-tekst" textAnchor="middle" y={5}>Skutt ned!</text>
          </g>
        </>
      ) : (
        <>
          <circle className="moc-blink" r={110} />
          <circle className="moc-sjokkbolge" r={200} />
          <g className="moc-sopp">
            <rect x={-11} y={-55} width={22} height={60} rx={8} />
            <ellipse cy={-66} rx={44} ry={25} />
          </g>
          <text className="moc-nuke-tekst" textAnchor="middle" y={-60}>Utslettet!</text>
          {omrade.naboer.map((id) => {
            const nabo = OMRADER.find((o) => o.id === id)
            if (!nabo || nabo.stengt) return null
            return (
              <text key={id} className="moc-nuke-tekst moc-nuke-nabo" textAnchor="middle" x={nabo.x - omrade.x} y={nabo.y - omrade.y - 6}>
                −50 %
              </text>
            )
          })}
        </>
      )}
    </g>
  )
}

/** Området rister, og en sprekk åpner seg. */
function JordskjelvEffekt({ effekt, onFerdig }: { effekt: Effekt; onFerdig: (id: string) => void }) {
  const omrade = OMRADER.find((o) => o.id === effekt.region_id)
  useFerdig(effekt.id, onFerdig)

  if (!omrade) return null
  return (
    <g className="moc-skjelv">
      <path className="moc-skjelv-flate" d={omrade.sti} />
      <g transform={`translate(${omrade.x} ${omrade.y})`}>
        <path className="moc-sprekk" d="M-46 -4 L-30 4 L-34 14 L-14 10 L-4 24 L8 8 L24 16 L30 2 L48 8" pathLength={1} />
        <text className="moc-nuke-tekst" textAnchor="middle" y={-30}>Jordskjelv!</text>
        <text className="moc-nuke-tekst moc-nuke-nabo" textAnchor="middle" y={48}>−50 %</text>
      </g>
    </g>
  )
}

/** Områdene til klanen som effekten gjelder. */
function klanensOmrader(omrader: Record<string, Omradestatus>, klan: string | null) {
  return OMRADER.filter((o) => klan !== null && omrader[o.id]?.clan_id === klan)
}

const SKY = 'M-22 8 a10 10 0 0 1 2-20 a14 14 0 0 1 26-4 a11 11 0 0 1 16 14 a8 8 0 0 1 -2 10 Z'

/** Mørke skyer med regn og lyn over alle områdene til klanen. */
function StormEffekt({ effekt, omrader, onFerdig }: { effekt: Effekt; omrader: Record<string, Omradestatus>; onFerdig: (id: string) => void }) {
  useFerdig(effekt.id, onFerdig)
  return (
    <g className="moc-storm">
      {klanensOmrader(omrader, effekt.clan_id).map((omrade, i) => (
        <g key={omrade.id} transform={`translate(${omrade.x} ${omrade.y - 6})`}>
          <g className="moc-regn">
            {[-14, -4, 6, 16].map((x) => (
              <line key={x} x1={x} y1={10} x2={x - 6} y2={26} />
            ))}
          </g>
          <path className="moc-lyn" d="M2 6 L-6 22 L1 22 L-4 36 L10 16 L3 16 L8 6 Z" />
          <path className="moc-sky" d={SKY} transform="scale(1.5)" />
          {i === 0 && (
            <text className="moc-nuke-tekst" textAnchor="middle" y={-34}>Storm!</text>
          )}
        </g>
      ))}
    </g>
  )
}

/** En kasse i fallskjerm lander i hvert område til klanen. */
function ForsyningEffekt({ effekt, omrader, onFerdig }: { effekt: Effekt; omrader: Record<string, Omradestatus>; onFerdig: (id: string) => void }) {
  useFerdig(effekt.id, onFerdig)
  return (
    <g className="moc-forsyning">
      {klanensOmrader(omrader, effekt.clan_id).map((omrade, i) => (
        <g key={omrade.id} transform={`translate(${omrade.x} ${omrade.y})`}>
          <g className="moc-fallskjerm" style={{ '--start': `${-omrade.y - 40}px` } as CSSProperties}>
            <path className="moc-skjerm" d="M-22 -34 a22 18 0 0 1 44 0 Z" />
            <path className="moc-snorer" d="M-22 -34 L-8 -12 M22 -34 L8 -12 M0 -34 L0 -12" />
            <rect className="moc-kasse" x={-10} y={-12} width={20} height={16} rx={2} />
          </g>
          {i === 0 && (
            <text className="moc-nuke-tekst" textAnchor="middle" y={-48}>Forsyninger!</text>
          )}
        </g>
      ))}
    </g>
  )
}

/** Et svart flagg med hodeskalle. Står på områdene piratene holder, og bæres fram når de sprer seg. */
function Piratflagg() {
  return (
    <>
      <line className="moc-piratflagg-stang" x1={0} y1={12} x2={0} y2={-14} />
      <path className="moc-piratflagg-duk" d="M0 -14 L20 -14 L17 -7 L20 0 L0 0 Z" />
      <circle className="moc-piratflagg-skalle" cx={8.5} cy={-8} r={3.2} />
      <path className="moc-piratflagg-skalle" d="M4 -3 L13 -3" />
    </>
  )
}

/** Piratskipet sett fra siden, med vannlinja i 0. Seiler mot høyre. */
function Piratskip() {
  return (
    <>
      <line className="moc-skip-mast" x1={0} y1={0} x2={0} y2={-44} />
      <path className="moc-skip-seil" d="M-17 -38 Q-2 -34 15 -38 L15 -12 Q-2 -16 -17 -12 Z" />
      <circle className="moc-piratflagg-skalle" cx={-1} cy={-25} r={4.5} />
      <path className="moc-skip-vimpel" d="M0 -44 L14 -48 L0 -52 Z" />
      <path className="moc-skip-skrog" d="M-30 -2 L30 -2 L22 12 L-24 12 Z" />
    </>
  )
}

/** Kanten av kartet som ligger nærmest punktet, litt utenfor, så skipet kommer inn fra havet. */
function narmesteKant(x: number, y: number) {
  const kanter = [
    { x: -60, y, avstand: x },
    { x: kart.bredde + 60, y, avstand: kart.bredde - x },
    { x, y: -60, avstand: y },
    { x, y: kart.hoyde + 60, avstand: kart.hoyde - y },
  ]
  return kanter.reduce((naermest, kant) => (kant.avstand < naermest.avstand ? kant : naermest))
}

/** Nedtellingen før piratene går i land. Bestemmes på serveren (moc_pirate_settings), her står den for å vises. */
export const NEDTELLING_MS = 5000

/**
 * Området piratene skal ta, blinker under nedtellingen. Fjernes når piratene går i land (useRunde), eller etter en
 * stund hvis landingen aldri kommer, for eksempel fordi klanene jaget piratene de skulle rykke fram fra.
 */
function PiratvarselEffekt({ effekt, onFerdig }: { effekt: Effekt; onFerdig: (id: string) => void }) {
  const omrade = OMRADER.find((o) => o.id === effekt.region_id)
  useFerdig(effekt.id, onFerdig, NEDTELLING_MS + 4000)
  if (!omrade) return null
  return <path className="moc-pirat-mal" d={omrade.sti} />
}

/** Etter nedtellingen: piratskipet seiler inn fra kanten av kartet, eller piratene marsjerer fra nabo-området. */
function PiratEffekt({ effekt, onFerdig }: { effekt: Effekt; onFerdig: (id: string) => void }) {
  const omrade = OMRADER.find((o) => o.id === effekt.region_id)
  const fra = OMRADER.find((o) => o.id === effekt.source_region_id)
  useFerdig(effekt.id, onFerdig, 3200)
  if (!omrade) return null

  const start = fra ?? narmesteKant(omrade.x, omrade.y)
  const bane = { '--fra-x': `${start.x - omrade.x}px`, '--fra-y': `${start.y - omrade.y}px` } as CSSProperties
  // Skipet seiler mot høyre, så det speilvendes når det kommer fra høyre side
  const speil = start.x > omrade.x ? 'scale(-1 1)' : undefined

  return (
    <g className="moc-pirater" transform={`translate(${omrade.x} ${omrade.y})`}>
      <g className={fra ? 'moc-pirater-marsj' : 'moc-pirater-seil'} style={bane}>
        {fra ? (
          <g transform="scale(1.6)">
            <Piratflagg />
          </g>
        ) : (
          <g transform={speil}>
            <Piratskip />
          </g>
        )}
      </g>
      <text className="moc-nuke-tekst moc-pirater-tekst" textAnchor="middle" y={-58}>
        Pirater!
      </text>
    </g>
  )
}

/** Piratflagget går ned når en klan tar området tilbake. */
function PiratJagetEffekt({ effekt, onFerdig }: { effekt: Effekt; onFerdig: (id: string) => void }) {
  const omrade = OMRADER.find((o) => o.id === effekt.region_id)
  useFerdig(effekt.id, onFerdig)
  if (!omrade) return null
  return (
    <g className="moc-pirater-jaget" transform={`translate(${omrade.x} ${omrade.y})`}>
      <g className="moc-pirater-flagg-ned" transform="translate(-6 0) scale(1.6)">
        <Piratflagg />
      </g>
      <text className="moc-nuke-tekst" textAnchor="middle" y={-34}>
        Piratene er jaget!
      </text>
    </g>
  )
}

function Karteffekt({ effekt, omrader, onFerdig }: { effekt: Effekt; omrader: Record<string, Omradestatus>; onFerdig: (id: string) => void }) {
  switch (effekt.effect) {
    case 'nuke_hit':
    case 'nuke_intercepted':
      return <NukeEffekt effekt={effekt} onFerdig={onFerdig} />
    case 'jordskjelv':
      return <JordskjelvEffekt effekt={effekt} onFerdig={onFerdig} />
    case 'storm':
      return <StormEffekt effekt={effekt} omrader={omrader} onFerdig={onFerdig} />
    case 'forsyninger':
      return <ForsyningEffekt effekt={effekt} omrader={omrader} onFerdig={onFerdig} />
    case 'pirater_varsel':
      return <PiratvarselEffekt effekt={effekt} onFerdig={onFerdig} />
    case 'pirater':
      return <PiratEffekt effekt={effekt} onFerdig={onFerdig} />
    case 'pirater_jaget':
      return <PiratJagetEffekt effekt={effekt} onFerdig={onFerdig} />
  }
}

export default function Kart({
  omrader,
  klaner,
  valgt,
  angripbare,
  onVelg,
  missilforsvar,
  mal,
  effekter,
  onEffektFerdig,
  stormKlaner,
}: Props) {
  const farge = new Map(klaner.map((k) => [k.id, k.color]))

  return (
    <svg className="moc-kart" viewBox={`0 0 ${kart.bredde} ${kart.hoyde}`} role="group" aria-label="Kart over Math of Clans">
      <path className="moc-kyst" d={kart.kyst} />
      {OMRADER.map((omrade) => {
        const status = omrader[omrade.id]
        const eier = status?.clan_id ? farge.get(status.clan_id) : undefined
        const klasser = ['moc-omrade', omrade.tema ? `moc-tema-${omrade.tema}` : 'moc-tema-ingen']
        if (omrade.stengt) klasser.push('moc-stengt')
        if (angripbare.has(omrade.id)) klasser.push('moc-angripbar')
        if (mal) klasser.push(mal.has(omrade.id) ? 'moc-mal' : 'moc-ikke-mal')
        const harForsvar = missilforsvar.includes(omrade.id)
        const iStorm = !!status?.clan_id && !!stormKlaner?.has(status.clan_id)
        const pirater = !!status?.pirates_since
        if (pirater) klasser.push('moc-pirat-omrade')
        const beskrivelse = omrade.stengt
          ? `${omrade.navn}, stengt`
          : `${omrade.navn}, ${pirater ? 'pirater, ' : ''}${status?.defenders ?? omrade.forsvarere} forsvarere${harForsvar ? ', missilforsvar' : ''}${iStorm ? ', storm' : ''}`
        return (
          <g
            key={omrade.id}
            className={klasser.join(' ')}
            role="button"
            tabIndex={0}
            aria-label={beskrivelse}
            aria-pressed={valgt === omrade.id}
            onClick={() => onVelg(omrade.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onVelg(omrade.id)
              }
            }}
          >
            <path d={omrade.sti} style={eier ? { fill: eier } : undefined} />
            <text className={`moc-navn${eier ? ' moc-navn-eid' : ''}`} x={omrade.x} y={omrade.y - (omrade.stengt ? 6 : 24)} textAnchor="middle">
              {linjer(omrade.navn).map((linje, i) => (
                <tspan key={linje} x={omrade.x} dy={i === 0 ? 0 : 15}>
                  {linje}
                </tspan>
              ))}
            </text>
            {!omrade.stengt && status && (
              <g className="moc-merke">
                <rect x={omrade.x - 20} y={omrade.y + 6} width={40} height={24} rx={12} />
                <text x={omrade.x} y={omrade.y + 23} textAnchor="middle">
                  {status.defenders}
                </text>
              </g>
            )}
            {harForsvar && (
              <path
                className="moc-skjold"
                transform={`translate(${omrade.x + 38} ${omrade.y + 18})`}
                d="M0 -11 L9 -7 V1 C9 6 5 10 0 12 C-5 10 -9 6 -9 1 V-7 Z"
              />
            )}
            {iStorm && (
              <path className="moc-stormsky" transform={`translate(${omrade.x - 38} ${omrade.y + 20}) scale(0.5)`} d={SKY} />
            )}
            {pirater && (
              <g className="moc-piratflagg" transform={`translate(${omrade.x - 42} ${omrade.y + 20})`}>
                <Piratflagg />
              </g>
            )}
          </g>
        )
      })}
      {/* Tegnes til slutt, så nabo-områdene ikke dekker kanten på det valgte området */}
      {valgt && <path className="moc-valgt-kant" d={OMRADER.find((o) => o.id === valgt)?.sti} />}
      {effekter.map((effekt) => (
        <Karteffekt key={effekt.id} effekt={effekt} omrader={omrader} onFerdig={onEffektFerdig} />
      ))}
    </svg>
  )
}
