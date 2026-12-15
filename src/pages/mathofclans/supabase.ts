import { useEffect, useState } from 'react'
import { createClient, FunctionsHttpError, type Session } from '@supabase/supabase-js'
import type { Handling } from './Spillskjerm.tsx'

// Publishable-nøkkelen er laget for å ligge åpent i frontend. Tilgangen styres av RLS i databasen.
const SUPABASE_URL = 'https://zyebusmnciiiwqszycsg.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_Xdpj3af3XtWNxNw4oWZguQ_fzpBa-yb'

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)

/** Spillerne ser bare brukernavn. Supabase Auth krever e-post, så vi lager en intern adresse. */
const EPOST_DOMENE = 'spillere.matteland.no'

export function tilEpost(brukernavn: string) {
  return `${brukernavn.trim().toLowerCase()}@${EPOST_DOMENE}`
}

export function tilBrukernavn(session: Session) {
  return session.user.email?.split('@')[0] ?? ''
}

/** Hovedadmin ser alle rom og oppretter lærere. Styrer bare hva som vises: den egentlige sjekken ligger i RLS og Edge Function. */
export function erHovedadmin(session: Session) {
  return session.user.app_metadata.role === 'admin'
}

/** Både hovedadmin og lærere har et eget rom de administrerer. */
export function kanAdministrere(session: Session) {
  return erHovedadmin(session) || session.user.app_metadata.role === 'laerer'
}

/** Kaller en Edge Function og gir enten svaret eller feilmeldingen fra serveren. */
export function lagHandling(funksjon: 'spill' | 'administrer-spillere'): Handling {
  return async (innhold) => {
    const { data, error } = await supabase.functions.invoke(funksjon, { body: innhold })
    if (!error) return { data }
    if (error instanceof FunctionsHttpError) {
      const svar = await error.context.json().catch(() => null)
      if (svar?.feil) return { feil: svar.feil as string }
    }
    return { feil: 'Fikk ikke kontakt med serveren.' }
  }
}

/** Gir `undefined` mens sesjonen lastes, og `null` når ingen er innlogget. */
export function useSesjon() {
  const [sesjon, setSesjon] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_hendelse, nySesjon) => {
      setSesjon(nySesjon)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return sesjon
}
