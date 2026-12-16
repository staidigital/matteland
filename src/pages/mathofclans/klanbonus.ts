// Klaner med færre spillere enn de største får flere soldater og mer gull per riktige svar: belønningen ganges med
// største klan / denne klanen. Serveren regner ut belønningen (moc_answer i supabase/spill-klanstorrelse.sql), og
// antallet per klan telles når runden starter (round_clans). Her regnes faktoren bare ut for å vises.

/** Faktoren for hver klan ut fra antall spillere. De største klanene får 1. */
export function klanfaktorer(antall: Record<string, number>): Record<string, number> {
  const storst = Math.max(0, ...Object.values(antall))
  return Object.fromEntries(Object.entries(antall).map(([klan, n]) => [klan, n > 0 ? storst / n : 1]))
}

/** Antall spillere per klan, for lagoversikten før runden starter. */
export function tellSpillere(spillere: { clan_id: string | null }[]): Record<string, number> {
  const antall: Record<string, number> = {}
  for (const s of spillere) if (s.clan_id) antall[s.clan_id] = (antall[s.clan_id] ?? 0) + 1
  return antall
}

/** «×1,33» */
export function formaterFaktor(faktor: number) {
  return `×${faktor.toLocaleString('nb-NO', { maximumFractionDigits: 2 })}`
}

/** «3 spillere · ×1,33», eller bare «4 spillere» når klanen ikke får bonus. */
export function klanstorrelse(antall: number, faktor = 1) {
  const spillere = `${antall} ${antall === 1 ? 'spiller' : 'spillere'}`
  return faktor > 1 + 1e-9 ? `${spillere} · ${formaterFaktor(faktor)}` : spillere
}

/** Forklaring til spillerne i klaner med bonus. */
export function bonusforklaring(faktor: number) {
  return `Klanen har færre spillere enn de største, så dere får ${formaterFaktor(faktor)} soldater og gull for hvert riktige svar.`
}
