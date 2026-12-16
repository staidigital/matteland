import type { ReactNode } from 'react'
import { settTema, useTema, type Tema } from '../tema.ts'

const VALG: { tema: Tema; navn: string; ikon: ReactNode }[] = [
  {
    tema: 'light',
    navn: 'Rutepapir',
    ikon: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
      </>
    ),
  },
  {
    tema: 'dark',
    navn: 'Tavle',
    ikon: (
      <>
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <path d="M6 13l3-4 3 2 4-4M8 21l2-4M16 21l-2-4" />
      </>
    ),
  },
]

/** Velger mellom rutepapir og tavle. Valget gjelder hele nettstedet og huskes. T i presentasjonene bytter det samme. */
export default function TemaBryter() {
  const tema = useTema()
  return (
    <div className="tema-bryter" role="group" aria-label="Tema">
      {VALG.map((v) => (
        <button key={v.tema} type="button" aria-pressed={tema === v.tema} onClick={() => settTema(v.tema)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {v.ikon}
          </svg>
          <span>{v.navn}</span>
        </button>
      ))}
    </div>
  )
}
