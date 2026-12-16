import { useCallback, useMemo, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import Spillskjerm, { type Handling } from './Spillskjerm.tsx'
import { erHovedadmin, lagHandling, supabase, useSesjon } from './supabase.ts'
import { useNaa, useRunde } from './useRunde.ts'
import './mathofclans.css'

// Hovedadmin er ikke spiller i demorunden, så «spill» brukes ikke, men Spillskjerm trenger den
const spill = lagHandling('spill')
const administrer = lagHandling('administrer-spillere')

/**
 * Demorunden til rommet, spilt av boter (spill-demo.sql). Bare for hovedadmin, som ser den som i en vanlig runde og
 * kan gripe inn med sabotasjepanelet. `?rom=<id>` gir demoen til et annet rom enn hovedadmins eget.
 */
export default function Demo() {
  const sesjon = useSesjon()

  if (sesjon === undefined) return null
  if (!sesjon || !erHovedadmin(sesjon)) return <Navigate to="/math-of-clans" replace />
  return <Demovisning brukerId={sesjon.user.id} />
}

function Demovisning({ brukerId }: { brukerId: string }) {
  const [sok] = useSearchParams()
  const valgtRom = sok.get('rom')
  const [venter, setVenter] = useState(false)
  const [melding, setMelding] = useState('')
  const naa = useNaa()

  // Demorommet byttes ut hver gang en ny demo startes, så det slås opp på nytt hver gang
  const romkilde = useCallback(async () => {
    let rom = valgtRom
    if (!rom) {
      const { data, error } = await supabase.rpc('moc_my_room')
      if (error) throw new Error('Kunne ikke hente demorunden. Prøver igjen snart.')
      rom = data as string | null
    }
    if (!rom) throw new Error('Brukeren din hører ikke til noe rom.')
    const { data, error } = await supabase.from('rooms').select('id').eq('demo_of', rom).maybeSingle()
    if (error) throw new Error('Kunne ikke hente demorunden. Prøver igjen snart.')
    return (data?.id as string | undefined) ?? null
  }, [valgtRom])

  const { tilstand, lastet, feil, settStatus, effekter, fjernEffekt, oppdaterForsvar, hent } = useRunde(brukerId, romkilde)

  // Edge Function finner rommet ut fra brukeren (eller `rom` for hovedadmin), og demorunden ut fra `demo`
  const rom = useMemo(() => (valgtRom ? { rom: valgtRom } : {}), [valgtRom])
  const administrerDemo: Handling = useCallback((innhold) => administrer({ ...innhold, ...rom, demo: true }), [rom])

  async function utfor(innhold: Record<string, unknown>, sporsmal: string) {
    if (!window.confirm(sporsmal)) return
    setVenter(true)
    setMelding('')
    const { feil: feilmelding } = await administrer({ ...innhold, ...rom })
    if (feilmelding) setMelding(feilmelding)
    await hent()
    setVenter(false)
  }

  const pagar = tilstand.runde !== null && Date.parse(tilstand.runde.ends_at) > naa

  return (
    <section className="moc-spillside">
      <div className="moc-spillhode">
        <h1>
          Math of Clans <span className="moc-demo-merke">Demo</span>
        </h1>
        <div className="moc-bruker">
          {pagar && (
            <button
              type="button"
              className="moc-knapp-liten"
              disabled={venter}
              onClick={() => void utfor({ handling: 'avslutt-runde', demo: true }, 'Avslutte demorunden nå?')}
            >
              Avslutt runden
            </button>
          )}
          {tilstand.runde && (
            <button
              type="button"
              className="moc-knapp-liten"
              disabled={venter}
              onClick={() => void utfor({ handling: 'slett-demo' }, 'Slette demoen? Botene og klanene forsvinner.')}
            >
              Slett demoen
            </button>
          )}
          <Link className="moc-lenke" to="/math-of-clans/admin">
            Til adminsiden
          </Link>
        </div>
      </div>

      {(feil || melding) && (
        <p className="moc-feil" role="alert">
          {melding || feil}
        </p>
      )}

      {lastet && !tilstand.runde && (
        <p className="moc-beskjed">
          Ingen demorunde nå. Start en fra <Link to="/math-of-clans/admin">adminsiden</Link>.
        </p>
      )}

      {lastet && tilstand.runde && (
        <>
          <p className="moc-beskjed">
            {pagar
              ? 'Botene spiller av seg selv. Du ser runden slik du ser en vanlig runde, og kan jevne ut kampen med panelet til høyre.'
              : 'Demorunden er over. Den slettes av seg selv om et kvarter, eller med «Slett demoen».'}
          </p>
          <Spillskjerm
            tilstand={tilstand}
            spillerId={brukerId}
            handling={spill}
            settStatus={settStatus}
            effekter={effekter}
            fjernEffekt={fjernEffekt}
            oppdaterForsvar={oppdaterForsvar}
            administrer={administrerDemo}
          />
        </>
      )}
    </section>
  )
}
