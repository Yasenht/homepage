import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import App from '../App'
import type { Content } from '../content/types'
import { loadHome, ManagedHome } from '../pages/HomePreview'
import '../pages/pages.css'
import { Closed, setDescription, setIcon, setRobots, siteContent, sitePages, useSiteLoad } from './site'
import type { Lang } from './types'

type Home = Awaited<ReturnType<typeof loadHome>>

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

/** What staff published for the homepage: undefined while waiting, null when the built-in text is used. */
function useHomeLoad(lang: Lang) {
  const [home, setHome] = useState<Home | null>()
  const spot = useRef<ReturnType<typeof reading>>(null)
  useEffect(() => {
    let on = true
    let shown = ''
    let wait: ReturnType<typeof setTimeout>
    const show = (h: Home) => {
      const text = JSON.stringify(h)
      if (text === shown) return
      shown = text
      spot.current = reading()
      setHome(h)
    }
    const kept = recall(lang)
    const t = setTimeout(() => setHome((h) => h ?? kept), 4000)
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
        else setHome((h) => h ?? null)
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

/** The homepage with what the dashboard published. Loaded only when a server is configured; without an answer the built-in page shows. */
export default function LiveHome({ t }: { t: Content }) {
  const arabic = t.locale === 'ar'
  const site = useSiteLoad()
  // The English page is published on its own; until then its built-in text shows.
  const home = useHomeLoad(t.locale)
  const ready = site !== undefined && home !== undefined
  useEffect(() => {
    if (!site) return
    if (!site.indexing) setRobots(true)
    setIcon(site.favicon)
    const text = arabic ? site : site.en
    if (text?.seoTitle) document.title = text.seoTitle
    if (text?.seoDescription) setDescription(text.seoDescription)
    if (arabic && site.language === 'ar') document.querySelector('link[hreflang="en"]')?.remove()
  }, [site, arabic])
  const managed = !!home
  useEffect(() => {
    if (window.scrollY > 80) return
    // The browser looked for the section before the page was drawn.
    if (ready && window.location.hash.length > 1) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [ready, managed])
  if (!ready) return null
  const content = site ? siteContent(site, t.locale) : t
  if (site?.maintenance) return <Closed t={content} site={site} />
  return home ? <ManagedHome data={home} site={site} lang={t.locale} /> : <App t={arabic || site?.en ? { ...content, pages: sitePages([], false, t.locale) } : content} />
}
