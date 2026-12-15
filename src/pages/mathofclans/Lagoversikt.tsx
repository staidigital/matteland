import type { CSSProperties } from 'react'
import type { Klan, Spiller } from './useRunde.ts'

type LagoversiktProps = {
  klaner: Klan[]
  spillere: Spiller[]
  spillerId: string
}

/**
 * Vises mellom «Vis lagene» og «Start runde», så spillerne kan finne lagkameratene sine før klokka begynner å gå.
 * Læreren og hovedadmin er ikke spillere, og ser bare oversikten over alle klanene, f.eks. for å vise den på tavla.
 */
export default function Lagoversikt({ klaner, spillere, spillerId }: LagoversiktProps) {
  const meg = spillere.find((s) => s.id === spillerId)
  const minKlan = klaner.find((k) => k.id === meg?.clan_id) ?? null
  const medlemmer = (klanId: string) => spillere.filter((s) => s.clan_id === klanId).map((s) => s.username)
  const lagkamerater = minKlan ? spillere.filter((s) => s.clan_id === minKlan.id && s.id !== spillerId).map((s) => s.username) : []

  return (
    <div className="moc-lag">
      {meg &&
        (minKlan ? (
          <div className="moc-lag-min" style={{ '--klanfarge': minKlan.color } as CSSProperties}>
            <p className="moc-lag-du">Du er i klan</p>
            <p className="moc-lag-navn">
              <span className="moc-prikk" style={{ background: minKlan.color }} aria-hidden="true" />
              {minKlan.name}
            </p>
            <p className="moc-lag-kamerater">
              {lagkamerater.length > 0 ? (
                <>
                  Sammen med <strong>{lagkamerater.join(', ')}</strong>
                </>
              ) : (
                'Du er alene i klanen.'
              )}
            </p>
          </div>
        ) : (
          <div className="moc-lag-min moc-lag-ute">
            <p className="moc-lag-navn">Du er ikke med i neste runde</p>
            <p className="moc-lag-kamerater">Spør læreren hvis du skal være med.</p>
          </div>
        ))}

      <p className="moc-lag-vent" role="status">
        {minKlan ? 'Sett deg sammen med klanen din, og vent' : 'Vent'} til læreren starter runden.
      </p>

      <h2 className="moc-lag-overskrift">Alle klanene</h2>
      <ul className="moc-lag-liste">
        {klaner.map((klan) => {
          const navn = medlemmer(klan.id)
          return (
            <li
              key={klan.id}
              className={klan.id === minKlan?.id ? 'moc-lag-egen' : undefined}
              style={{ '--klanfarge': klan.color } as CSSProperties}
            >
              <strong>
                <span className="moc-prikk" style={{ background: klan.color }} aria-hidden="true" />
                {klan.name}
                {klan.id === minKlan?.id && <span className="moc-lag-merke"> (din klan)</span>}
              </strong>
              <span className="moc-lag-medlemmer">{navn.length > 0 ? navn.join(', ') : 'Ingen spillere'}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
