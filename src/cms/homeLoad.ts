import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { loadHome } from '../pages/HomePreview'
import type { Lang } from './types'

export type Home = Awaited<ReturnType<typeof loadHome>>

/** The last complete answer, so a server that is slow to wake does not hide sections from a returning visitor. */
const DAYS = 7
// The name of the built file: another release never reads data shaped for this one.
const BUILD = import.meta.url
const keyOf = (lang: Lang) => `jehaz-home-${lang}`
function recall(lang: Lang): Home | null {
  try {
    const x = JSON.parse(localStorage.getItem(keyOf(lang)) ?? 'null')
    return x?.build === BUILD && Date.now() - x.at < DAYS * 86_400_000 ? x.home : null
  } catch {
    return null
  }
}
function remember(lang: Lang, home: Home) {
  try {
    localStorage.setItem(keyOf(lang), JSON.stringify({ build: BUILD, at: Date.now(), home }))
  } catch {
    /* storage is full or blocked: the next visit asks the server as usual */
  }
}

/** Seconds between tries. A sleeping server can need about a minute. */
const WAITS = [1, 2, 4, 8, 12, 15, 20, 30]

/** The section being read and where it stands on the screen. */
function reading() {
  if (window.scrollY <= 80) return null
  const at = [...document.querySelectorAll<HTMLElement>('main > section[id]')].findLast((s) => s.getBoundingClientRect().top <= 120)
  return at ? { id: at.id, top: at.getBoundingClientRect().top } : null
}

/**
 * What staff published for the homepage: undefined while waiting, null when the built-in text is used.
 * Every page takes its header and footer from it. `early` shows the last answer at once and refreshes it after.
 */
export function useHomeLoad(lang: Lang, early = false) {
  const [state, setState] = useState<{ lang: Lang; home: Home | null }>()
  const spot = useRef<ReturnType<typeof reading>>(null)
  const saved = useMemo(() => (early ? recall(lang) : null), [early, lang])
  // Another language is another menu: nothing of the first one may stay.
  const home = state?.lang === lang ? state.home : (saved ?? undefined)
  useEffect(() => {
    let on = true
    let shown = ''
    let wait: ReturnType<typeof setTimeout>
    const show = (h: Home) => {
      const text = JSON.stringify(h)
      if (text === shown) return
      shown = text
      spot.current = reading()
      setState({ lang, home: h })
    }
    const kept = recall(lang)
    /** Only when nothing is shown yet. */
    const settle = (h: Home | null) => setState((s) => (s?.lang === lang && s.home ? s : { lang, home: h }))
    const t = setTimeout(() => settle(kept), 4000)
    const load = async (n: number) => {
      let done = false
      try {
        const h = await loadHome(false, lang)
        if (!on) return
        done = !h.partial
        if (done) remember(lang, h)
        // With a part missing, the last complete page is the better one.
        show(done ? h : (kept ?? h))
      } catch {
        if (!on) return
        if (kept) show(kept)
        else settle(null)
      }
      if (!done && n < WAITS.length) wait = setTimeout(() => void load(n + 1), WAITS[n] * 1000)
    }
    void load(0)
    return () => {
      on = false
      clearTimeout(t)
      clearTimeout(wait)
    }
  }, [lang])
  // Sections that arrive late must not move the page under someone who is already reading it.
  useLayoutEffect(() => {
    const s = spot.current
    spot.current = null
    const el = s && document.getElementById(s.id)
    if (el) window.scrollBy({ top: el.getBoundingClientRect().top - s.top, behavior: 'instant' })
  }, [home])
  return home
}
