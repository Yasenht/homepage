import { useEffect, useState } from 'react'
import App from '../App'
import type { Content } from '../content/types'
import { loadHome, ManagedHome } from '../pages/HomePreview'
import '../pages/pages.css'
import { Closed, setDescription, setIcon, setRobots, siteContent, useSiteLoad } from './site'

type Home = Awaited<ReturnType<typeof loadHome>>

/** What staff published for the homepage: undefined while waiting, null when the built-in text is used. */
function useHomeLoad(on: boolean) {
  const [home, setHome] = useState<Home | null | undefined>(on ? undefined : null)
  useEffect(() => {
    if (!on) return
    let mounted = true
    let late = false
    const t = setTimeout(() => {
      late = true
      setHome((h) => h ?? null)
    }, 4000)
    loadHome(false).then(
      // A late answer must not move the page under someone who is already reading it.
      (h) => mounted && !(late && window.scrollY > 80) && setHome(h),
      () => mounted && setHome(null),
    )
    return () => {
      mounted = false
      clearTimeout(t)
    }
  }, [on])
  return home
}

/** The homepage with what the dashboard published. Loaded only when a server is configured; without an answer the built-in page shows. */
export default function LiveHome({ t }: { t: Content }) {
  const arabic = t.locale === 'ar'
  const site = useSiteLoad()
  // The English page is not managed from the dashboard.
  const home = useHomeLoad(arabic)
  const ready = site !== undefined && home !== undefined
  useEffect(() => {
    if (!site) return
    if (!site.indexing) setRobots(true)
    setIcon(site.favicon)
    if (!arabic) return
    if (site.seoTitle) document.title = site.seoTitle
    if (site.seoDescription) setDescription(site.seoDescription)
    if (site.language === 'ar') document.querySelector('link[hreflang="en"]')?.remove()
  }, [site, arabic])
  useEffect(() => {
    // The browser looked for the section before the page was drawn.
    if (ready && window.location.hash.length > 1) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [ready])
  if (!ready) return null
  const content = !site ? t : arabic ? siteContent(site) : { ...t, brand: { ...t.brand, logo: site.logo } }
  if (site?.maintenance) return <Closed t={content} site={site} />
  return home ? <ManagedHome data={home} site={site} /> : <App t={content} />
}
