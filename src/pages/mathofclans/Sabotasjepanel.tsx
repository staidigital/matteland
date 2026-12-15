import { useState } from 'react'
import {
  FORSYNINGER_PER_SPILLER,
  klokke,
  ledelse,
  STORMLENGDER,
  type Inngrep,
  type Plassering,
  type Sabotasje,
} from './sabotasje.ts'
import type { Klan } from './useRunde.ts'

const INNGREP: { id: Inngrep; navn: string; forklaring: string }[] = [
  {
    id: 'forsyninger',
    navn: 'Forsyninger',
    forklaring: `Hver spiller i klanen får ${FORSYNINGER_PER_SPILLER} soldater. Hjelper en klan som henger etter.`,
  },
  {
    id: 'jordskjelv',
    navn: 'Jordskjelv',
    forklaring: 'Et område mister halvparten av forsvarerne. Missilforsvar hjelper ikke.',
  },
  {
    id: 'storm',
    navn: 'Storm',
    forklaring: 'Klanen kan ikke angripe eller sende nuker en stund. Forsterke og løse oppgaver går fint.',
  },
]

function Ledelse({ liste, antallOmrader }: { liste: Plassering[]; antallOmrader: number }) {
  const info = ledelse(liste, antallOmrader)
  if (!info) return null
  const { forste, andre, forsprang, grunner } = info

  return (
    <div className={`moc-ledelse${grunner.length ? ' moc-ledelse-varsel' : ''}`}>
      <p>
        <span className="moc-prikk" style={{ background: forste.klan.color }} />
        {forsprang === 0 ? (
          <span>
            <strong>{forste.klan.name}</strong> og <strong>{andre.klan.name}</strong> står likt med {forste.poeng} poeng.
          </span>
        ) : (
          <span>
            <strong>{forste.klan.name}</strong> leder med <strong>{forsprang}</strong> poeng ({forste.poeng} mot {andre.poeng}{' '}
            for {andre.klan.name}) og har {forste.omrader} av {antallOmrader} områder.
          </span>
        )}
      </p>
      {grunner.length > 0 && <p className="moc-ledelse-grunn">Altfor stor ledelse: {grunner.join(' og ')}.</p>}
    </div>
  )
}

/** Lærerens verktøy for å jevne ut en skjev kamp. Vises bare for læreren mens runden pågår. */
export default function Sabotasjepanel({
  sabotasje,
  liste,
  antallOmrader,
  stormer,
  kanSikte,
  visKart,
}: {
  sabotasje: Sabotasje
  liste: Plassering[]
  antallOmrader: number
  stormer: Record<string, number>
  kanSikte: boolean
  visKart: () => void
}) {
  const { valgt, velg, sikter, setSikter, venter, melding, utfor } = sabotasje
  const [minutter, setMinutter] = useState(2)
  const inngrep = INNGREP.find((i) => i.id === valgt)!
  // Forsyninger er for dem som henger etter, så de svakeste står først
  const klaner = valgt === 'forsyninger' ? [...liste].reverse() : liste

  function velgKlan(klan: Klan) {
    if (valgt === 'forsyninger') {
      void utfor(
        { inngrep: 'forsyninger', klan: klan.id },
        `Sende forsyninger til ${klan.name}? Hver spiller i klanen får ${FORSYNINGER_PER_SPILLER} soldater.`,
        `Forsyningene er på vei til ${klan.name}.`,
      )
    } else {
      const enhet = minutter === 1 ? 'minutt' : 'minutter'
      void utfor(
        { inngrep: 'storm', klan: klan.id, minutter },
        `Sende en storm over ${klan.name}? Klanen kan ikke angripe eller sende nuker på ${minutter} ${enhet}.`,
        `Stormen raser over ${klan.name} i ${minutter} ${enhet}.`,
      )
    }
  }

  return (
    <section className="moc-panel moc-sabotasje" aria-labelledby="moc-sabotasje-tittel">
      <h2 id="moc-sabotasje-tittel">Jevn ut kampen</h2>
      <Ledelse liste={liste} antallOmrader={antallOmrader} />

      <fieldset className="moc-valg">
        <legend>Inngrep</legend>
        <div className="moc-knapper">
          {INNGREP.map((i) => (
            <button key={i.id} type="button" className="moc-knapp-liten" aria-pressed={valgt === i.id} onClick={() => velg(i.id)}>
              {i.navn}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="moc-sabotasje-forklaring">{inngrep.forklaring}</p>

      {valgt === 'storm' && (
        <fieldset className="moc-valg">
          <legend>Varighet</legend>
          <div className="moc-knapper">
            {STORMLENGDER.map((m) => (
              <button key={m} type="button" className="moc-knapp-liten" aria-pressed={minutter === m} onClick={() => setMinutter(m)}>
                {m} min
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {valgt === 'jordskjelv' ? (
        sikter ? (
          <p className="moc-sabotasje-sikte" role="status">
            <strong>Klikk på området på kartet.</strong>
            <button type="button" className="moc-kontroll-avbryt" onClick={() => setSikter(false)}>
              Avbryt
            </button>
          </p>
        ) : (
          <button
            type="button"
            className="moc-knapp moc-sabotasje-knapp"
            disabled={venter || !kanSikte}
            onClick={() => {
              setSikter(true)
              visKart()
            }}
          >
            Velg område på kartet
          </button>
        )
      ) : (
        <ul className="moc-sabotasje-klaner" aria-label={valgt === 'forsyninger' ? 'Send forsyninger til' : 'Send storm over'}>
          {klaner.map(({ klan, poeng }) => {
            const storm = stormer[klan.id] as number | undefined
            return (
              <li key={klan.id}>
                <button
                  type="button"
                  className="moc-knapp-liten moc-sabotasje-klan"
                  disabled={venter || (valgt === 'storm' && storm !== undefined)}
                  onClick={() => velgKlan(klan)}
                >
                  <span className="moc-prikk" style={{ background: klan.color }} />
                  <span className="moc-stilling-navn">{klan.name}</span>
                  <span className="moc-sabotasje-poeng">{storm !== undefined ? `storm ${klokke(storm)}` : `${poeng} p`}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {melding && (
        <p className={`${melding.riktig ? 'moc-riktig' : 'moc-feil'} moc-sabotasje-melding`} role="status">
          {melding.tekst}
        </p>
      )}
    </section>
  )
}
