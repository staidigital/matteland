import { useSyncExternalStore } from 'react'

/** «dark» er den grønne tavla, «light» er rutepapiret. Tavla er standard. */
export type Tema = 'light' | 'dark'

// Samme nøkkel og standard som skriptet i index.html, som setter temaet før React starter
const NOKKEL = 'matteland-tema'
const STANDARD: Tema = 'dark'

const lytte = new Set<() => void>()

export function lesTema(): Tema {
  const t = document.documentElement.dataset.theme
  return t === 'light' || t === 'dark' ? t : STANDARD
}

export function settTema(tema: Tema) {
  document.documentElement.dataset.theme = tema
  try {
    localStorage.setItem(NOKKEL, tema)
  } catch {
    // Privat modus eller blokkert lagring: temaet gjelder bare til siden lastes på nytt
  }
  lytte.forEach((f) => f())
}

export function byttTema() {
  settTema(lesTema() === 'dark' ? 'light' : 'dark')
}

// Valg i en annen fane slår også inn her
window.addEventListener('storage', (e) => {
  if (e.key !== NOKKEL) return
  document.documentElement.dataset.theme = e.newValue === 'light' ? 'light' : STANDARD
  lytte.forEach((f) => f())
})

function abonner(f: () => void) {
  lytte.add(f)
  return () => lytte.delete(f)
}

export function useTema(): Tema {
  return useSyncExternalStore(abonner, lesTema)
}
