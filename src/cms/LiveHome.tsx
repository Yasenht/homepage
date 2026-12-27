import { useEffect } from 'react'
import App from '../App'
import type { Content } from '../content/types'
import { ManagedHome } from '../pages/HomePreview'
import '../pages/pages.css'
import { Closed, setDescription, setIcon, setRobots, siteContent, sitePages, useSiteLoad } from './site'
import { useHomeLoad } from './homeLoad'

/** Goes to a section and stays there while fonts and pictures still change the height above it, or until the visitor moves. */
function arrive(id: string) {
  const jump = () => document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
  jump()
  const size = new ResizeObserver(jump)
  size.observe(document.body)
  const events = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'hashchange']
  const stop = () => {
    size.disconnect()
    clearTimeout(t)
    for (const e of events) window.removeEventListener(e, stop)
  }
  const t = setTimeout(stop, 3000)
  for (const e of events) window.addEventListener(e, stop, { passive: true })
  return stop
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
    const id = window.location.hash.slice(1)
    if (ready && id) return arrive(id)
  }, [ready, managed])
  if (!ready) return null
  const content = site ? siteContent(site, t.locale) : t
  if (site?.maintenance) return <Closed t={content} site={site} />
  return home ? <ManagedHome data={home} site={site} lang={t.locale} /> : <App t={arabic || site?.en ? { ...content, pages: sitePages([], false, t.locale) } : content} />
}
