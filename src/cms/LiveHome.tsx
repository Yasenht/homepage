import { useEffect } from 'react'
import App from '../App'
import type { Content } from '../content/types'
import { Closed, setDescription, setIcon, setRobots, siteContent, useSiteLoad } from './site'

/** The static homepage with the dashboard settings applied. Loaded only when a server is configured. */
export default function LiveHome({ t }: { t: Content }) {
  const site = useSiteLoad()
  const arabic = t.locale === 'ar'
  useEffect(() => {
    if (!site) return
    if (!site.indexing) setRobots(true)
    setIcon(site.favicon)
    if (!arabic) return
    if (site.seoTitle) document.title = site.seoTitle
    if (site.seoDescription) setDescription(site.seoDescription)
    if (site.language === 'ar') document.querySelector('link[hreflang="en"]')?.remove()
  }, [site, arabic])
  if (site === undefined) return null
  // The English text is not managed from the dashboard, so it keeps its own names.
  const content = !site ? t : arabic ? siteContent(site) : { ...t, brand: { ...t.brand, logo: site.logo } }
  return site?.maintenance ? <Closed t={content} site={site} /> : <App t={content} />
}
