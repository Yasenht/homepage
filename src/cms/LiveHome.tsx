import { useEffect, useState } from 'react'
import App from '../App'
import type { Content } from '../content/types'
import { loadHome, ManagedHome } from '../pages/HomePreview'
import '../pages/pages.css'
import { Closed, setDescription, setIcon, setRobots, siteContent, sitePages, useSiteLoad } from './site'
import type { Lang } from './types'

type Home = Awaited<ReturnType<typeof loadHome>>

/** What staff published for the homepage: undefined while waiting, null when the built-in text is used. */
function useHomeLoad(lang: Lang) {
  const [home, setHome] = useState<Home | null>()
  useEffect(() => {
    let mounted = true
    let late = false
    const t = setTimeout(() => {
      late = true
      setHome((h) => h ?? null)
    }, 4000)
    loadHome(false, lang).then(
      // A late answer must not move the page under someone who is already reading it.
      (h) => mounted && !(late && window.scrollY > 80) && setHome(h),
      () => mounted && setHome(null),
    )
    return () => {
      mounted = false
      clearTimeout(t)
    }
  }, [lang])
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
  useEffect(() => {
    // The browser looked for the section before the page was drawn.
    if (ready && window.location.hash.length > 1) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [ready])
  if (!ready) return null
  const content = site ? siteContent(site, t.locale) : t
  if (site?.maintenance) return <Closed t={content} site={site} />
  return home ? <ManagedHome data={home} site={site} lang={t.locale} /> : <App t={arabic || site?.en ? { ...content, pages: sitePages([], false, t.locale) } : content} />
}
