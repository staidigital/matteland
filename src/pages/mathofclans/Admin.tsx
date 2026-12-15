import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { klanfaktorer, klanstorrelse, tellSpillere } from './klanbonus.ts'
import { erHovedadmin, kanAdministrere, supabase, useSesjon } from './supabase.ts'
import { TEMAER } from './temaer.ts'
import { useNaa } from './useRunde.ts'
import './mathofclans.css'

type Spiller = { id: string; brukernavn: string; passord: string; klan: string | null; med: boolean; mappe: string | null }
type Klan = { id: string; name: string; color: string }
/** En mappe i rommet, f.eks. én klasse. Spillere uten mappe vises under «Uten mappe». */
type Mappe = { id: string; navn: string }
type Mappegruppe = { id: string; navn: string; spillere: Spiller[]; ekte: boolean }
/** Vektede poeng per minutt i de siste rundene. `anslatt` betyr at spilleren ikke har historikk og har fått medianen. */
type Styrke = { styrke: number; runder: number; anslatt: boolean }
type Runde = { id: string; ends_at: string; topics: string[] | null }
/** En rad i klanoversikten. `justert` er samlet styrke ganget med bonusen, eller null uten styrketall. */
type Klanrad = Klan & { antall: number; faktor: number; justert: number | null }
type Rom = { id: string; navn: string; eier: string }

const ADJEKTIV = ['rask', 'modig', 'klok', 'sterk', 'stille', 'vill', 'lur', 'glad', 'stolt', 'kjapp', 'tapper', 'sprek']
const DYR = ['drage', 'ulv', 'ravn', 'bjorn', 'rev', 'orn', 'elg', 'gaupe', 'hauk', 'oter', 'hjort', 'tiger']

function tilfeldig(antall: number) {
  return crypto.getRandomValues(new Uint32Array(1))[0] % antall
}

/** Lager passord som er enkle å dele ut, for eksempel «modig-ulv-482». Uten æøå, så de er lette å skrive. */
function lagPassord() {
  return `${ADJEKTIV[tilfeldig(ADJEKTIV.length)]}-${DYR[tilfeldig(DYR.length)]}-${100 + tilfeldig(900)}`
}

/** Sender en handling til Edge Function, og gir tilbake feilmeldingen hvis den feiler. */
async function kall(innhold: Record<string, unknown>) {
  const { error } = await supabase.functions.invoke('administrer-spillere', { body: innhold })
  if (!error) return null
  if (error instanceof FunctionsHttpError) {
    const svar = await error.context.json().catch(() => null)
    if (svar?.feil) return svar.feil as string
  }
  return 'Fikk ikke kontakt med serveren.'
}

/** Brukes i nedtrekksmenyene for spillere uten mappe, og som id på den gruppa. */
const UTEN_MAPPE = 'uten-mappe'
const ALLE_MAPPER = 'alle'

function sammenlignNavn(a: string, b: string) {
  return a.localeCompare(b, 'nb', { numeric: true, sensitivity: 'base' })
}

function antallSpillere(antall: number) {
  return `${antall} ${antall === 1 ? 'spiller' : 'spillere'}`
}

function formaterStyrke(styrke: number) {
  return styrke.toLocaleString('nb-NO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

function klokkeslett(tid: string) {
  return new Date(tid).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })
}

export default function Admin() {
  const sesjon = useSesjon()

  if (sesjon === undefined) return null
  if (!sesjon || !kanAdministrere(sesjon)) return <Navigate to="/math-of-clans" replace />
  return <Administrasjon brukerId={sesjon.user.id} hovedadmin={erHovedadmin(sesjon)} />
}

/** En lærer ser bare sitt eget rom. Hovedadmin ser alle, og velger hvilket som skal administreres. */
function Administrasjon({ brukerId, hovedadmin }: { brukerId: string; hovedadmin: boolean }) {
  const [rom, setRom] = useState<Rom[] | null>(null)
  const [valgt, setValgt] = useState<string | null>(null)
  const [feil, setFeil] = useState('')
  // Økes når spillerne i et rom endres, så romoversikten henter tallene på nytt
  const [versjon, setVersjon] = useState(0)

  const hentRom = useCallback(async () => {
    // Demorommene (spill-demo.sql) vises bare i demokortet til rommet de hører til
    const { data, error } = await supabase.from('rooms').select('id, name, owner_id').is('demo_of', null).order('name')
    if (error) {
      setFeil('Kunne ikke hente rommene.')
      return
    }
    setFeil('')
    setRom(data.map((rad) => ({ id: rad.id, navn: rad.name, eier: rad.owner_id })))
  }, [])

  useEffect(() => {
    void hentRom()
  }, [hentRom])

  const meldEndring = useCallback(() => setVersjon((v) => v + 1), [])

  const aktivt = rom?.find((r) => r.id === valgt) ?? rom?.find((r) => r.eier === brukerId) ?? rom?.[0]

  return (
    <section className="moc-admin">
      <div className="kicker">Math of Clans</div>
      <h1>Administrer</h1>
      <Link className="moc-lenke" to="/math-of-clans">
        Tilbake til spillet
      </Link>

      {feil && (
        <p className="moc-feil" role="alert">
          {feil}
        </p>
      )}

      {hovedadmin && rom && (
        <Romoversikt
          rom={rom}
          brukerId={brukerId}
          aktivt={aktivt?.id ?? null}
          velg={setValgt}
          hentRom={hentRom}
          versjon={versjon}
        />
      )}

      {rom && !aktivt && <p className="moc-beskjed">Brukeren din har ikke noe rom ennå.</p>}

      {aktivt && (
        <Spilleradministrasjon
          key={aktivt.id}
          rom={aktivt.id}
          romnavn={hovedadmin ? aktivt.navn : null}
          hovedadmin={hovedadmin}
          meldEndring={meldEndring}
        />
      )}
    </section>
  )
}

type RomoversiktProps = {
  rom: Rom[]
  brukerId: string
  aktivt: string | null
  velg: (id: string) => void
  hentRom: () => Promise<void>
  versjon: number
}

/** Bare for hovedadmin: alle rommene med lærer, antall spillere og runde, og skjema for å opprette nye lærere. */
function Romoversikt({ rom, brukerId, aktivt, velg, hentRom, versjon }: RomoversiktProps) {
  const [antall, setAntall] = useState<Map<string, number>>(new Map())
  const [runder, setRunder] = useState<Map<string, string>>(new Map())
  const [passordFor, setPassordFor] = useState<Map<string, string>>(new Map())
  const [brukernavn, setBrukernavn] = useState('')
  const [passord, setPassord] = useState(lagPassord)
  const [feil, setFeil] = useState('')
  const [venter, setVenter] = useState(false)

  const hentOversikt = useCallback(async () => {
    const [spillerSvar, rundeSvar, passordSvar] = await Promise.all([
      supabase.from('players').select('room_id').eq('is_bot', false),
      supabase.from('rounds').select('room_id, ends_at').gt('ends_at', new Date().toISOString()),
      supabase.from('player_credentials').select('user_id, password_plain'),
    ])
    if (spillerSvar.error || rundeSvar.error || passordSvar.error) {
      setFeil('Kunne ikke hente oversikten over rommene.')
      return
    }
    const teller = new Map<string, number>()
    for (const rad of spillerSvar.data) teller.set(rad.room_id, (teller.get(rad.room_id) ?? 0) + 1)
    setAntall(teller)
    setRunder(new Map(rundeSvar.data.map((rad) => [rad.room_id, rad.ends_at])))
    setPassordFor(new Map(passordSvar.data.map((rad) => [rad.user_id, rad.password_plain])))
  }, [])

  useEffect(() => {
    void hentOversikt()
  }, [hentOversikt, versjon, rom])

  async function utfor(innhold: Record<string, unknown>) {
    setVenter(true)
    setFeil('')
    const feilmelding = await kall(innhold)
    if (feilmelding) setFeil(feilmelding)
    // Henter også etter en feil, for sletting av en lærer kan ha stoppet halvveis
    await hentRom()
    await hentOversikt()
    setVenter(false)
    return !feilmelding
  }

  async function opprett(event: FormEvent) {
    event.preventDefault()
    if (await utfor({ handling: 'opprett-laerer', brukernavn, passord })) {
      setBrukernavn('')
      setPassord(lagPassord())
    }
  }

  function byttPassord(r: Rom) {
    if (window.confirm(`Gi ${r.navn} nytt passord? Det gamle slutter å virke.`)) {
      void utfor({ handling: 'bytt-laererpassord', rom: r.id, passord: lagPassord() })
    }
  }

  function slett(r: Rom) {
    const spillere = antall.get(r.id) ?? 0
    const med = spillere > 0 ? ` og de ${spillere} spillerne i rommet` : ''
    if (window.confirm(`Slette læreren ${r.navn}${med}? Dette kan ikke angres.`)) {
      void utfor({ handling: 'slett-laerer', rom: r.id })
    }
  }

  const totalt = [...antall.values()].reduce((sum, n) => sum + n, 0)

  return (
    <>
      <div className="moc-kort">
        <h2>Rom og lærere</h2>
        <p className="moc-beskjed">
          <strong>{totalt}</strong> spillere i <strong>{rom.length}</strong> rom. Velg et rom for å se og styre spillerne der.
        </p>
        <ul className="moc-spillere moc-rom">
          {rom.map((r) => {
            const eget = r.eier === brukerId
            const slutter = runder.get(r.id)
            return (
              <li key={r.id}>
                <span className="moc-spiller-info">
                  <strong>
                    {r.navn}
                    {eget && ' (ditt rom)'}
                  </strong>
                  {!eget && <code>{passordFor.get(r.eier) ?? ''}</code>}
                  <span className="moc-rom-status">
                    {antall.get(r.id) ?? 0} spillere{slutter ? ` · runde pågår til ${klokkeslett(slutter)}` : ''}
                  </span>
                </span>
                <div className="moc-spiller-valg">
                  <button type="button" className="moc-knapp-liten" aria-pressed={r.id === aktivt} onClick={() => velg(r.id)}>
                    {r.id === aktivt ? 'Valgt' : 'Velg'}
                  </button>
                  {!eget && (
                    <>
                      <button type="button" className="moc-knapp-liten" disabled={venter} onClick={() => byttPassord(r)}>
                        Nytt passord
                      </button>
                      <button type="button" className="moc-knapp-liten" disabled={venter} onClick={() => slett(r)}>
                        Slett
                      </button>
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
        {feil && (
          <p className="moc-feil" role="alert">
            {feil}
          </p>
        )}
      </div>

      <form className="moc-kort" onSubmit={opprett}>
        <h2>Ny lærer</h2>
        <p className="moc-beskjed">Læreren får et eget rom, og ser og styrer bare spillerne sine.</p>
        <label htmlFor="moc-laerer-brukernavn">Brukernavn</label>
        <input
          id="moc-laerer-brukernavn"
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={brukernavn}
          onChange={(e) => setBrukernavn(e.target.value)}
        />

        <label htmlFor="moc-laerer-passord">Passord</label>
        <div className="moc-felt-rad">
          <input
            id="moc-laerer-passord"
            type="text"
            autoComplete="off"
            spellCheck={false}
            required
            minLength={6}
            value={passord}
            onChange={(e) => setPassord(e.target.value)}
          />
          <button type="button" className="moc-knapp-liten" onClick={() => setPassord(lagPassord())}>
            Nytt forslag
          </button>
        </div>

        <button type="submit" className="moc-knapp" disabled={venter}>
          Opprett lærer
        </button>
      </form>
    </>
  )
}

type SpilleradministrasjonProps = {
  rom: string
  /** Vises som overskrift når hovedadmin kan bytte mellom rom. */
  romnavn: string | null
  /** Demorunder er bare for hovedadmin */
  hovedadmin: boolean
  meldEndring: () => void
}

function Spilleradministrasjon({ rom, romnavn, hovedadmin, meldEndring }: SpilleradministrasjonProps) {
  const [spillere, setSpillere] = useState<Spiller[] | null>(null)
  const [klaner, setKlaner] = useState<Klan[]>([])
  const [runde, setRunde] = useState<Runde | null>(null)
  const [minutter, setMinutter] = useState('15')
  const [pirater, setPirater] = useState(true)
  const [klanstorrelse, setKlanstorrelse] = useState('4')
  const [fordeling, setFordeling] = useState<'balansert' | 'tilfeldig'>('balansert')
  const [styrker, setStyrker] = useState<Map<string, Styrke>>(new Map())
  // Antall spillere per klan da runden startet (round_clans). Tomt mellom rundene og for runder fra før bonusen.
  const [rundeKlaner, setRundeKlaner] = useState<Record<string, number>>({})
  // Null til læreren endrer noe: da gjelder temaene fra forrige runde, eller alle
  const [temaer, setTemaer] = useState<string[] | null>(null)
  const [brukernavn, setBrukernavn] = useState('')
  const [passord, setPassord] = useState(lagPassord)
  const [feil, setFeil] = useState('')
  const [venter, setVenter] = useState(false)
  const [lagrerValg, setLagrerValg] = useState(0)
  const [mapper, setMapper] = useState<Mappe[]>([])
  const [nyMappe, setNyMappe] = useState('')
  // Mappen som vises i lista: ALLE_MAPPER, UTEN_MAPPE eller id-en til en mappe
  const [visMappe, setVisMappe] = useState(ALLE_MAPPER)
  // Mappen nye spillere legges i. Følger mappen som vises, men kan endres i skjemaet.
  const [nySpillerMappe, setNySpillerMappe] = useState(UTEN_MAPPE)
  const [lukket, setLukket] = useState<Set<string>>(new Set())
  // Flyttemodus: avkrysningsboksene merker spillere som skal flyttes, i stedet for å velge dem til neste runde
  const [flyttemodus, setFlyttemodus] = useState(false)
  const [merket, setMerket] = useState<Set<string>>(new Set())
  const [flyttTil, setFlyttTil] = useState(UTEN_MAPPE)

  const hentSpillere = useCallback(async () => {
    // Tabellene peker begge på auth.users, så de hentes hver for seg og settes sammen her
    const [spillerSvar, passordSvar, klanSvar, rundeSvar, styrkeSvar, mappeSvar] = await Promise.all([
      supabase.from('players').select('id, username, clan_id, in_next_round, folder_id').eq('room_id', rom).order('username'),
      supabase.from('player_credentials').select('user_id, password_plain'),
      supabase.from('clans').select('id, name, color').eq('room_id', rom).order('name'),
      supabase.from('rounds').select('id, ends_at, topics').eq('room_id', rom).order('started_at', { ascending: false }).limit(1).maybeSingle(),
      supabase.rpc('moc_room_strengths', { p_room: rom }),
      supabase.from('folders').select('id, name').eq('room_id', rom),
    ])
    if (spillerSvar.error || passordSvar.error || klanSvar.error || rundeSvar.error || mappeSvar.error) {
      setFeil('Kunne ikke hente spillerne.')
      return
    }
    const passordFor = new Map(passordSvar.data.map((rad) => [rad.user_id, rad.password_plain]))
    setSpillere(
      spillerSvar.data.map((rad) => ({
        id: rad.id,
        brukernavn: rad.username,
        passord: passordFor.get(rad.id) ?? '',
        klan: rad.clan_id,
        med: rad.in_next_round,
        mappe: rad.folder_id,
      })),
    )
    setMapper(
      mappeSvar.data.map((rad) => ({ id: rad.id as string, navn: rad.name as string })).sort((a, b) => sammenlignNavn(a.navn, b.navn)),
    )
    setKlaner(klanSvar.data)
    setRunde(rundeSvar.data)
    const storrelseSvar = rundeSvar.data
      ? await supabase.from('round_clans').select('clan_id, players').eq('round_id', rundeSvar.data.id)
      : null
    setRundeKlaner(Object.fromEntries((storrelseSvar?.data ?? []).map((rad) => [rad.clan_id, rad.players])))
    // Styrken er bare til hjelp, så siden virker uten den (f.eks. før spill-styrke.sql er kjørt)
    const rader = (styrkeSvar.data ?? []) as { player_id: string; strength: number; rounds: number; estimated: boolean }[]
    setStyrker(
      new Map(rader.map((rad) => [rad.player_id, { styrke: Number(rad.strength), runder: rad.rounds, anslatt: rad.estimated }])),
    )
  }, [rom])

  useEffect(() => {
    void hentSpillere()
  }, [hentSpillere])

  /** Kjører en handling, viser eventuell feil og oppdaterer lista. Gir `true` hvis det gikk bra. */
  async function utfor(innhold: Record<string, unknown>) {
    setVenter(true)
    setFeil('')
    const feilmelding = await kall({ ...innhold, rom })
    if (feilmelding) setFeil(feilmelding)
    else {
      await hentSpillere()
      meldEndring()
    }
    setVenter(false)
    return !feilmelding
  }

  async function opprett(event: FormEvent) {
    event.preventDefault()
    const mappe = mapper.some((m) => m.id === nySpillerMappe) ? nySpillerMappe : null
    if (await utfor({ handling: 'opprett', brukernavn, passord, mappe })) {
      setBrukernavn('')
      setPassord(lagPassord())
    }
  }

  async function opprettMappe(event: FormEvent) {
    event.preventDefault()
    if (await utfor({ handling: 'opprett-mappe', navn: nyMappe })) setNyMappe('')
  }

  function endreMappe(mappe: Mappe) {
    const navn = window.prompt('Nytt navn på mappen:', mappe.navn)?.trim()
    if (navn && navn !== mappe.navn) void utfor({ handling: 'endre-mappe', mappe: mappe.id, navn })
  }

  async function slettMappe(mappe: Mappe, antall: number) {
    const med = antall === 0 ? '' : ` ${antall === 1 ? 'Spilleren' : `De ${antall} spillerne`} i den havner i «Uten mappe».`
    if (!window.confirm(`Slette mappen ${mappe.navn}?${med}`)) return
    if (await utfor({ handling: 'slett-mappe', mappe: mappe.id })) {
      if (visMappe === mappe.id) velgVisning(ALLE_MAPPER)
      if (nySpillerMappe === mappe.id) setNySpillerMappe(UTEN_MAPPE)
    }
  }

  /** Viser én mappe, eller alle. Nye spillere legges i mappen som vises. */
  function velgVisning(mappe: string) {
    setVisMappe(mappe)
    if (mappe !== ALLE_MAPPER) setNySpillerMappe(mappe)
  }

  function byttLukket(id: string, apen: boolean) {
    setLukket((forrige) => {
      if (apen !== forrige.has(id)) return forrige
      const neste = new Set(forrige)
      if (apen) neste.delete(id)
      else neste.add(id)
      return neste
    })
  }

  function byttFlyttemodus() {
    if (!flytter && !mapper.some((m) => m.id === flyttTil)) setFlyttTil(mapper[0]?.id ?? UTEN_MAPPE)
    setFlyttemodus(!flytter)
    setMerket(new Set())
  }

  function merk(ider: string[], merkes: boolean) {
    setMerket((forrige) => {
      const neste = new Set(forrige)
      for (const id of ider) {
        if (merkes) neste.add(id)
        else neste.delete(id)
      }
      return neste
    })
  }

  async function flyttMerkede() {
    const mappe = mapper.some((m) => m.id === flyttTil) ? flyttTil : null
    if (await utfor({ handling: 'sett-mappe', ider: merkede.map((s) => s.id), mappe })) setMerket(new Set())
  }

  function byttPassord(spiller: Spiller) {
    if (window.confirm(`Gi ${spiller.brukernavn} nytt passord? Det gamle slutter å virke.`)) {
      void utfor({ handling: 'bytt-passord', id: spiller.id, passord: lagPassord() })
    }
  }

  function slett(spiller: Spiller) {
    if (window.confirm(`Slette ${spiller.brukernavn}? Dette kan ikke angres.`)) {
      void utfor({ handling: 'slett', id: spiller.id })
    }
  }

  /** Oppdaterer lista med en gang, så det går raskt å krysse av flere spillere etter hverandre. */
  async function settMed(spiller: Spiller, med: boolean) {
    setSpillere((liste) => liste && liste.map((s) => (s.id === spiller.id ? { ...s, med } : s)))
    setFeil('')
    setLagrerValg((antall) => antall + 1)
    const feilmelding = await kall({ handling: 'sett-med', id: spiller.id, med, rom })
    if (feilmelding) {
      setFeil(feilmelding)
      await hentSpillere()
    }
    setLagrerValg((antall) => antall - 1)
  }

  const rundePagar = runde !== null && new Date(runde.ends_at) > new Date()
  const alleTemaer = TEMAER.map((t) => t.id)
  const valgteTemaer = temaer ?? (runde?.topics?.length ? runde.topics : alleTemaer)
  const rundensTemaer = runde?.topics?.length ? TEMAER.filter((t) => runde.topics?.includes(t.id)) : TEMAER

  function visLagene() {
    if (runde && !window.confirm('Nullstille forrige runde og vise de nye lagene?')) return
    // Temaene fra forrige runde er standardvalget, og de forsvinner med runden. Derfor låses valget her.
    if (temaer === null) setTemaer(valgteTemaer)
    void utfor({ handling: 'vis-lagene' })
  }

  function byttTema(id: string) {
    setTemaer(valgteTemaer.includes(id) ? valgteTemaer.filter((t) => t !== id) : [...valgteTemaer, id])
  }

  const deltakere = spillere?.filter((s) => s.med) ?? []
  const utenKlan = deltakere.filter((s) => !s.klan)
  // Mellom rundene vises klanene slik de blir i neste runde. Under en runde gjelder antallet fra da den startet, og
  // runder som startet før bonusen fantes (ingen rader i round_clans), får ingen bonus.
  const klanmedlemmer = rundePagar ? (spillere ?? []).filter((s) => s.klan) : deltakere
  const antallNaa = tellSpillere(klanmedlemmer.map((s) => ({ clan_id: s.klan })))
  const harRundeKlaner = Object.keys(rundeKlaner).length > 0
  const antallPerKlan = rundePagar && harRundeKlaner ? rundeKlaner : antallNaa
  const faktorer: Record<string, number> = rundePagar && !harRundeKlaner ? {} : klanfaktorer(antallPerKlan)
  const klanrader: Klanrad[] = klaner.map((klan) => {
    const faktor = faktorer[klan.id] ?? 1
    const sum = klanmedlemmer.filter((s) => s.klan === klan.id).reduce((total, s) => total + (styrker.get(s.id)?.styrke ?? 0), 0)
    return { ...klan, antall: antallPerKlan[klan.id] ?? 0, faktor, justert: styrker.size > 0 ? sum * faktor : null }
  })

  // Flyttemodus gir bare mening når det finnes mapper, og slutter hvis den siste mappen slettes
  const flytter = flyttemodus && mapper.length > 0
  // Spillere som er slettet siden de ble merket, regnes ikke med
  const merkede = spillere?.filter((s) => merket.has(s.id)) ?? []
  const grupper: Mappegruppe[] = [
    ...mapper.map((m) => ({ ...m, spillere: spillere?.filter((s) => s.mappe === m.id) ?? [], ekte: true })),
    { id: UTEN_MAPPE, navn: 'Uten mappe', spillere: spillere?.filter((s) => !s.mappe) ?? [], ekte: false },
  ]
  // Mappen i filteret kan ha blitt slettet i en annen fane
  const visesMappe = grupper.some((g) => g.id === visMappe) ? visMappe : ALLE_MAPPER
  // «Uten mappe» vises bare når den har spillere, eller når den er valgt i filteret
  const synlige = grupper.filter((g) =>
    visesMappe === ALLE_MAPPER ? g.ekte || g.spillere.length > 0 : g.id === visesMappe,
  )

  /** Én rad i spillerlista. I flyttemodus merker avkrysningsboksen spilleren i stedet for å velge den til neste runde. */
  function spillerrad(spiller: Spiller) {
    const erMerket = merket.has(spiller.id)
    return (
      <li
        key={spiller.id}
        className={flytter ? (erMerket ? 'moc-spiller-merket' : undefined) : spiller.med ? undefined : 'moc-spiller-ute'}
      >
        <label className="moc-spiller-med">
          {flytter ? (
            <input
              type="checkbox"
              checked={erMerket}
              aria-label={`Merk ${spiller.brukernavn} for flytting`}
              onChange={(e) => merk([spiller.id], e.target.checked)}
            />
          ) : (
            <input
              type="checkbox"
              checked={spiller.med}
              aria-label={`${spiller.brukernavn} er med i neste runde`}
              onChange={(e) => void settMed(spiller, e.target.checked)}
            />
          )}
          <span className="moc-spiller-info">
            <strong>{spiller.brukernavn}</strong>
            <code>{spiller.passord}</code>
            {styrker.has(spiller.id) && <SpillerStyrke styrke={styrker.get(spiller.id)!} />}
          </span>
        </label>
        {!flytter && (
          <div className="moc-spiller-valg">
            {spiller.med && klaner.length > 0 && (
              <select
                className="moc-admin-klan"
                aria-label={`Klan for ${spiller.brukernavn}`}
                disabled={venter || rundePagar}
                value={spiller.klan ?? ''}
                onChange={(e) => void utfor({ handling: 'sett-klan', id: spiller.id, klan: e.target.value })}
              >
                <option value="">Ingen klan</option>
                {klaner.map((klan) => (
                  <option key={klan.id} value={klan.id}>
                    {klan.name}
                  </option>
                ))}
              </select>
            )}
            <button type="button" className="moc-knapp-liten" disabled={venter} onClick={() => byttPassord(spiller)}>
              Nytt passord
            </button>
            <button type="button" className="moc-knapp-liten" disabled={venter} onClick={() => slett(spiller)}>
              Slett
            </button>
          </div>
        )}
      </li>
    )
  }

  function mappeseksjon(gruppe: Mappegruppe) {
    const medIMappen = gruppe.spillere.filter((s) => s.med).length
    // Alle i mappen, og bare de, er allerede valgt
    const erValgt = gruppe.spillere.length > 0 && medIMappen === gruppe.spillere.length && deltakere.length === medIMappen
    const alleMerket = gruppe.spillere.length > 0 && gruppe.spillere.every((s) => merket.has(s.id))
    const mappe = gruppe.ekte ? { id: gruppe.id, navn: gruppe.navn } : null
    return (
      <details
        key={gruppe.id}
        className="moc-mappe"
        open={!lukket.has(gruppe.id)}
        onToggle={(e) => byttLukket(gruppe.id, e.currentTarget.open)}
      >
        <summary>
          <span className="moc-mappe-navn">{gruppe.navn}</span>
          <span className="moc-mappe-antall">
            {antallSpillere(gruppe.spillere.length)}
            {gruppe.spillere.length > 0 && ` · ${medIMappen} med i neste runde`}
          </span>
        </summary>
        <div className="moc-mappe-valg">
          {flytter ? (
            gruppe.spillere.length > 0 && (
              <button
                type="button"
                className="moc-knapp-liten"
                onClick={() => merk(gruppe.spillere.map((s) => s.id), !alleMerket)}
              >
                {alleMerket ? 'Fjern merkingen' : 'Merk alle i mappen'}
              </button>
            )
          ) : (
            <>
              <button
                type="button"
                className="moc-knapp-liten"
                disabled={venter || lagrerValg > 0 || gruppe.spillere.length === 0 || erValgt}
                onClick={() => void utfor({ handling: 'velg-mappe-til-runde', mappe: mappe?.id ?? null })}
              >
                {erValgt ? 'Valgt til neste runde' : mappe ? 'Bruk denne klassen i neste runde' : 'Bruk disse i neste runde'}
              </button>
              {mappe && (
                <>
                  <button type="button" className="moc-knapp-liten" disabled={venter} onClick={() => endreMappe(mappe)}>
                    Gi nytt navn
                  </button>
                  <button
                    type="button"
                    className="moc-knapp-liten"
                    disabled={venter}
                    onClick={() => void slettMappe(mappe, gruppe.spillere.length)}
                  >
                    Slett mappen
                  </button>
                </>
              )}
            </>
          )}
        </div>
        {gruppe.spillere.length === 0 ? (
          <p className="moc-mappe-tom">Ingen spillere i mappen.</p>
        ) : (
          <ul className="moc-spillere">{gruppe.spillere.map(spillerrad)}</ul>
        )}
      </details>
    )
  }

  return (
    <>
      {romnavn && <h2 className="moc-admin-romnavn">Rommet {romnavn}</h2>}

      <div className="moc-kort">
        <h2>Runde</h2>
        {rundePagar ? (
          <>
            <div className="moc-admin-rad">
              <p className="moc-beskjed">
                Runden slutter klokka {klokkeslett(runde.ends_at)}.
                <br />
                Temaer: {rundensTemaer.map((t) => t.navn).join(', ')}.
              </p>
              <button
                type="button"
                className="moc-knapp"
                disabled={venter}
                onClick={() => {
                  if (window.confirm('Avslutte runden nå?')) void utfor({ handling: 'avslutt-runde' })
                }}
              >
                Avslutt runden
              </button>
            </div>
            {klanrader.length > 0 && <Klanoversikt klaner={klanrader} tekst="Antall spillere per klan da runden startet." />}
          </>
        ) : (
          <>
            <div className="moc-admin-rad">
              <label>
                Spillere per klan
                <select value={klanstorrelse} onChange={(e) => setKlanstorrelse(e.target.value)}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label>
                Fordeling
                <select value={fordeling} onChange={(e) => setFordeling(e.target.value as 'balansert' | 'tilfeldig')}>
                  <option value="balansert">Balansert</option>
                  <option value="tilfeldig">Tilfeldig</option>
                </select>
              </label>
              <button
                type="button"
                className="moc-knapp"
                disabled={venter || lagrerValg > 0 || deltakere.length === 0}
                onClick={() => {
                  if (klaner.length === 0 || window.confirm('Lage nye klaner? De gamle forsvinner.')) {
                    void utfor({ handling: 'fordel-klaner', storrelse: Number(klanstorrelse), fordeling })
                  }
                }}
              >
                Fordel på klaner
              </button>
            </div>
            {klaner.length > 0 && utenKlan.length > 0 && (
              <p className="moc-admin-varsel" role="status">
                Uten klan: {utenKlan.map((s) => s.brukernavn).join(', ')}. De blir ikke med før de får en klan.
              </p>
            )}
            {klanrader.length > 0 && (
              <Klanoversikt
                klaner={klanrader}
                tekst={`Klanene i neste runde. Antallet låses når runden starter.${
                  styrker.size > 0 ? ' Styrken er poeng per minutt fra tidligere runder, ganget med bonusen.' : ''
                }`}
              />
            )}
            {klaner.length > 0 && (
              <div className="moc-admin-rad moc-admin-vis-lagene">
                <button type="button" className="moc-knapp" disabled={venter || lagrerValg > 0} onClick={visLagene}>
                  Vis lagene
                </button>
                <p className="moc-beskjed">
                  {runde
                    ? 'Spillerne ser fortsatt forrige runde. «Vis lagene» nullstiller den og viser de nye klanene.'
                    : 'Spillerne ser lagene nå. Endrer du klanene, trykker du «Vis lagene» igjen.'}
                </p>
              </div>
            )}
            <fieldset className="moc-admin-temaer">
              <legend>Temaer i oppgavene</legend>
              <div className="moc-admin-temarutenett">
                {TEMAER.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className="moc-admin-tema"
                    aria-pressed={valgteTemaer.includes(t.id)}
                    onClick={() => byttTema(t.id)}
                  >
                    <strong>{t.navn}</strong>
                    <span>{t.sted}</span>
                  </button>
                ))}
              </div>
              {valgteTemaer.length === 0 ? (
                <p className="moc-admin-varsel" role="status">
                  Velg minst ett tema.
                </p>
              ) : (
                valgteTemaer.length < alleTemaer.length && (
                  <button type="button" className="moc-admin-alle" onClick={() => setTemaer(alleTemaer)}>
                    Velg alle
                  </button>
                )
              )}
            </fieldset>
            <div className="moc-admin-rad moc-admin-start">
              <label>
                Minutter
                <select value={minutter} onChange={(e) => setMinutter(e.target.value)}>
                  {[10, 15, 20, 30, 45].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label className="moc-admin-pirater" title="Av og til går pirater i land og tar et tilfeldig kystområde">
                <input type="checkbox" checked={pirater} onChange={(e) => setPirater(e.target.checked)} />
                Pirater
              </label>
              <button
                type="button"
                className="moc-knapp"
                disabled={venter || lagrerValg > 0 || klaner.length === 0 || valgteTemaer.length === 0}
                onClick={() =>
                  void utfor({
                    handling: 'start-runde',
                    minutter: Number(minutter),
                    temaer: alleTemaer.filter((t) => valgteTemaer.includes(t)),
                    pirater,
                  })
                }
              >
                Start runde
              </button>
            </div>
          </>
        )}
      </div>

      {hovedadmin && <Demokort rom={rom} />}

      <form className="moc-kort" onSubmit={opprettMappe}>
        <h2>Mapper</h2>
        <p className="moc-beskjed moc-mappe-forklaring">
          Del spillerne inn i mapper, for eksempel én per klasse. Da kan du velge en hel klasse til neste runde med én knapp.
        </p>
        <label htmlFor="moc-ny-mappe">Ny mappe</label>
        <div className="moc-felt-rad">
          <input
            id="moc-ny-mappe"
            type="text"
            autoComplete="off"
            placeholder="F.eks. 1T-A"
            required
            maxLength={40}
            value={nyMappe}
            onChange={(e) => setNyMappe(e.target.value)}
          />
          <button type="submit" className="moc-knapp-liten" disabled={venter || !nyMappe.trim()}>
            Opprett mappe
          </button>
        </div>
      </form>

      <form className="moc-kort" onSubmit={opprett}>
        <h2>Ny spiller</h2>
        <label htmlFor="moc-nytt-brukernavn">Brukernavn</label>
        <input
          id="moc-nytt-brukernavn"
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={brukernavn}
          onChange={(e) => setBrukernavn(e.target.value)}
        />

        <label htmlFor="moc-nytt-passord">Passord</label>
        <div className="moc-felt-rad">
          <input
            id="moc-nytt-passord"
            type="text"
            autoComplete="off"
            spellCheck={false}
            required
            minLength={6}
            value={passord}
            onChange={(e) => setPassord(e.target.value)}
          />
          <button type="button" className="moc-knapp-liten" onClick={() => setPassord(lagPassord())}>
            Nytt forslag
          </button>
        </div>

        {mapper.length > 0 && (
          <>
            <label htmlFor="moc-ny-spiller-mappe">Mappe</label>
            <select
              id="moc-ny-spiller-mappe"
              className="moc-admin-mappevalg"
              value={mapper.some((m) => m.id === nySpillerMappe) ? nySpillerMappe : UTEN_MAPPE}
              onChange={(e) => setNySpillerMappe(e.target.value)}
            >
              {mapper.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.navn}
                </option>
              ))}
              <option value={UTEN_MAPPE}>Uten mappe</option>
            </select>
          </>
        )}

        <button type="submit" className="moc-knapp" disabled={venter}>
          Opprett spiller
        </button>
      </form>

      {feil && (
        <p className="moc-feil" role="alert">
          {feil}
        </p>
      )}

      {spillere?.length === 0 && <p className="moc-beskjed">Ingen spillere ennå.</p>}

      {spillere && spillere.length > 0 && (
        <p className="moc-admin-antall">
          <strong>{deltakere.length} av {spillere.length}</strong> spillere er med i neste runde.
        </p>
      )}

      {/* Uten mapper blir lista som før, uten gruppering */}
      {spillere && spillere.length > 0 && mapper.length === 0 && (
        <ul className="moc-spillere">{spillere.map(spillerrad)}</ul>
      )}

      {spillere && mapper.length > 0 && (
        <>
          <div className="moc-admin-rad moc-mappeverktoy">
            <label>
              Vis
              <select value={visesMappe} onChange={(e) => velgVisning(e.target.value)}>
                <option value={ALLE_MAPPER}>Alle mapper</option>
                {grupper.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.navn} ({g.spillere.length})
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="moc-knapp-liten"
              aria-pressed={flytter}
              disabled={spillere.length === 0}
              onClick={byttFlyttemodus}
            >
              Flytt spillere
            </button>
          </div>
          {flytter && (
            <p className="moc-mappe-forklaring moc-flytt-hjelp">
              Kryss av spillerne du vil flytte, og velg mappe nederst.
            </p>
          )}

          {synlige.map(mappeseksjon)}

          {flytter && (
            <div className="moc-flytt" role="region" aria-label="Flytt merkede spillere">
              <span>
                <strong>{merkede.length}</strong> merket
              </span>
              <label>
                Flytt til
                <select
                  value={grupper.some((g) => g.id === flyttTil) ? flyttTil : UTEN_MAPPE}
                  onChange={(e) => setFlyttTil(e.target.value)}
                >
                  {grupper.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.navn}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="moc-knapp"
                disabled={venter || merkede.length === 0}
                onClick={() => void flyttMerkede()}
              >
                Flytt
              </button>
              <button type="button" className="moc-knapp-liten" onClick={byttFlyttemodus}>
                Ferdig
              </button>
            </div>
          )}
        </>
      )}
    </>
  )
}

/** Vises bare for læreren. Spillere uten historikk har fått medianen i rommet, og får ikke noe tall. */
/**
 * Antall spillere og bonusen for hver klan. Klaner med færre spillere enn de største får belønningen per riktige svar
 * ganget med bonusen (klanbonus.ts). Styrken vises ganget med bonusen, fordi det er den balansert fordeling jevner ut.
 */
/** Hvor mange sekunder det i snitt går mellom hver gang en bot gjør noe (rounds i spill-demo.sql). */
const DEMOTEMPO = [
  { sekunder: 20, navn: 'Rolig' },
  { sekunder: 10, navn: 'Normal' },
  { sekunder: 5, navn: 'Raskt' },
  { sekunder: 2, navn: 'Spol fram' },
]

type Demo = { id: string; slutter: string | null; boter: number; klaner: number }

/**
 * Bare for hovedadmin. Demorunde med boter (spill-demo.sql), for å teste spillet alene. Botene spiller i et eget demorom, så de
 * blander seg aldri med spillerne i rommet, og demoen kan kjøres mens klassen spiller en vanlig runde.
 */
function Demokort({ rom }: { rom: string }) {
  const [demo, setDemo] = useState<Demo | null>(null)
  const [boter, setBoter] = useState('12')
  const [klaner, setKlaner] = useState('4')
  const [minutter, setMinutter] = useState('10')
  const [tempo, setTempo] = useState('10')
  const [skjev, setSkjev] = useState(false)
  const [pirater, setPirater] = useState(true)
  const [feil, setFeil] = useState('')
  const [venter, setVenter] = useState(false)
  const naa = useNaa()

  const hentDemo = useCallback(async () => {
    const { data: demorom, error } = await supabase.from('rooms').select('id').eq('demo_of', rom).maybeSingle()
    if (error) {
      setFeil('Kunne ikke hente demorunden.')
      return
    }
    if (!demorom) {
      setDemo(null)
      return
    }
    const [rundeSvar, botSvar, klanSvar] = await Promise.all([
      supabase.from('rounds').select('ends_at').eq('room_id', demorom.id).maybeSingle(),
      supabase.from('players').select('id', { count: 'exact', head: true }).eq('room_id', demorom.id),
      supabase.from('clans').select('id', { count: 'exact', head: true }).eq('room_id', demorom.id),
    ])
    setDemo({
      id: demorom.id,
      slutter: rundeSvar.data?.ends_at ?? null,
      boter: botSvar.count ?? 0,
      klaner: klanSvar.count ?? 0,
    })
  }, [rom])

  useEffect(() => {
    void hentDemo()
  }, [hentDemo])

  async function utfor(innhold: Record<string, unknown>) {
    setVenter(true)
    setFeil('')
    const feilmelding = await kall({ ...innhold, rom })
    if (feilmelding) setFeil(feilmelding)
    await hentDemo()
    setVenter(false)
    return !feilmelding
  }

  function start() {
    if (demo && !window.confirm('Starte en ny demorunde? Den gamle slettes.')) return
    void utfor({
      handling: 'start-demo',
      boter: Number(boter),
      klaner: Number(klaner),
      minutter: Number(minutter),
      tempo: Number(tempo),
      skjev,
      pirater,
    })
  }

  const pagar = demo?.slutter != null && Date.parse(demo.slutter) > naa
  const lenke = `/math-of-clans/demo?rom=${rom}`

  return (
    <div className="moc-kort">
      <h2>Demorunde</h2>
      <p className="moc-beskjed moc-demo-forklaring">
        Test spillet alene: botene svarer på oppgaver, angriper og forsterker av seg selv, og du følger med som i en vanlig
        runde. De spiller i et eget demorom, så spillerne i rommet merker ingenting, og demorunder teller ikke i
        statistikken. Bare du som hovedadmin ser demokortet.
      </p>

      {demo && (
        <div className="moc-admin-rad moc-demo-status">
          <p className="moc-beskjed">
            {pagar && demo.slutter
              ? `Demorunden pågår til klokka ${klokkeslett(demo.slutter)}.`
              : 'Demorunden er over, og slettes av seg selv et kvarter etter at den sluttet.'}{' '}
            {demo.boter} boter i {demo.klaner} klaner.
          </p>
          <Link className="moc-knapp moc-demo-apne" to={lenke}>
            Åpne demoen
          </Link>
          <button
            type="button"
            className="moc-knapp-liten"
            disabled={venter}
            onClick={() => {
              if (window.confirm('Slette demoen? Botene og klanene forsvinner.')) void utfor({ handling: 'slett-demo' })
            }}
          >
            Slett demoen
          </button>
        </div>
      )}

      <div className="moc-admin-rad moc-admin-start">
        <label>
          Boter
          <select
            value={boter}
            onChange={(e) => {
              setBoter(e.target.value)
              if (Number(klaner) > Number(e.target.value)) setKlaner(e.target.value)
            }}
          >
            {[4, 6, 8, 12, 16, 20, 30, 40].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Klaner
          <select value={klaner} onChange={(e) => setKlaner(e.target.value)}>
            {[2, 3, 4, 5, 6, 7, 8, 9, 10]
              .filter((n) => n <= Number(boter))
              .map((n) => (
                <option key={n}>{n}</option>
              ))}
          </select>
        </label>
        <label>
          Minutter
          <select value={minutter} onChange={(e) => setMinutter(e.target.value)}>
            {[5, 10, 15, 20, 30].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Tempo
          <select value={tempo} onChange={(e) => setTempo(e.target.value)}>
            {DEMOTEMPO.map((t) => (
              <option key={t.sekunder} value={t.sekunder}>
                {t.navn}
              </option>
            ))}
          </select>
        </label>
        <label title="Den første klanen får flinke boter som handler oftere, så den tar ledelsen. Fint for å teste «Jevn ut kampen».">
          <input type="checkbox" checked={skjev} onChange={(e) => setSkjev(e.target.checked)} />
          Skjev kamp
        </label>
        <label title="Av og til går pirater i land og tar et tilfeldig kystområde">
          <input type="checkbox" checked={pirater} onChange={(e) => setPirater(e.target.checked)} />
          Pirater
        </label>
        <button type="button" className="moc-knapp" disabled={venter} onClick={start}>
          Start demorunde
        </button>
      </div>

      {feil && (
        <p className="moc-feil" role="alert">
          {feil}
        </p>
      )}
    </div>
  )
}

function Klanoversikt({ klaner, tekst }: { klaner: Klanrad[]; tekst: string }) {
  return (
    <div className="moc-admin-klanstyrke">
      <p>{tekst}</p>
      <ul>
        {klaner.map((klan) => (
          <li key={klan.id}>
            <span className="moc-admin-klanfarge" style={{ background: klan.color }} aria-hidden="true" />
            <span>
              {klan.name} <span className="moc-admin-klanantall">({klanstorrelse(klan.antall, klan.faktor)})</span>
            </span>
            {klan.justert !== null && <strong>{formaterStyrke(klan.justert)}</strong>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function SpillerStyrke({ styrke }: { styrke: Styrke }) {
  if (styrke.anslatt) return <span className="moc-spiller-styrke">Ingen runder ennå</span>
  return (
    <span className="moc-spiller-styrke">
      Styrke {formaterStyrke(styrke.styrke)} ({styrke.runder} {styrke.runder === 1 ? 'runde' : 'runder'})
    </span>
  )
}
