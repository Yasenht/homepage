/** What the dashboard settings change on the public site: names, icon, search tags, contact lines and the maintenance screen. */
import { createContext, useContext, useEffect, useState } from 'react'
import ar from '../content/ar'
import type { Content, NavItem } from '../content/types'
import { api } from './api'
import { safeHref, thumbnail } from './format'
import { IS_DEMO } from './http'
import type { MenuLink, PublicSettings } from './types'

export interface SiteInfo extends PublicSettings {
  logo: string
  favicon: string
}

async function loadSite(): Promise<SiteInfo> {
  const s = await api.public.settings()
  const media = await api.public.media([s.logoId, s.faviconId].filter(Boolean)).catch(() => [])
  const logo = media.find((m) => m.id === s.logoId)
  return { ...s, logo: logo ? thumbnail(logo, 480) : '', favicon: media.find((m) => m.id === s.faviconId)?.url ?? '' }
}

/** Settings of the site: undefined while waiting, null when they are not available and the built-in text is used. */
export function useSiteLoad() {
  const [site, setSite] = useState<SiteInfo | null>()
  useEffect(() => {
    let on = true
    // A slow server must not keep visitors from the page; a late answer still applies.
    const t = setTimeout(() => setSite((s) => s ?? null), 4000)
    loadSite().then(
      (s) => on && setSite(s),
      () => on && setSite(null),
    )
    return () => {
      on = false
      clearTimeout(t)
    }
  }, [])
  return site
}

export const SiteCtx = createContext<SiteInfo | null>(null)
export const useSite = () => useContext(SiteCtx)

function setMeta(name: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
  if (!content) return el?.remove()
  if (!el) {
    el = document.createElement('meta')
    el.name = name
    document.head.append(el)
  }
  el.content = content
}

export function setIcon(href: string) {
  if (!href) return
  for (const l of document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]')) {
    l.removeAttribute('type')
    l.href = href
  }
}

export const setRobots = (hide: boolean) => setMeta('robots', hide ? 'noindex, nofollow' : '')
export const setDescription = (text: string) => setMeta('description', text)

export interface Head {
  title?: string
  description?: string
  noindex?: boolean
}
/** Title, description and robots of the open page. Call it once per page, after its data is there. */
export function useHead({ title, description, noindex = false }: Head) {
  const site = useSite()
  useEffect(() => {
    const name = site?.siteName || ar.brand.full
    document.title = title ? `${title} | ${name}` : site?.seoTitle || name
    setDescription(description || site?.seoDescription || site?.siteDescription || ar.hero.lead)
    setRobots(IS_DEMO || noindex || site?.indexing === false)
  }, [site, title, description, noindex])
}

/** Staff write one address for both places: `#about` is a section of the homepage, `#/news` an inner page. */
export function siteHref(href: string, inner = false) {
  const v = safeHref(href)
  if (v.startsWith('#/')) return inner ? v : `/pages/${v}`
  return inner && v.startsWith('#') ? `/${v}` : v
}

export const menuNav = (links: MenuLink[], inner = false): NavItem[] =>
  links.filter((l) => l.visible).map((l) => ({ id: l.id, label: l.label, hint: l.hint, href: siteHref(l.href, inner) }))

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`

/** The built-in Arabic text with what the settings replace. */
export function siteContent(s: SiteInfo | null): Content {
  if (!s) return ar
  const place = s.mapLat !== null && s.mapLng !== null
  return {
    ...ar,
    brand: s.siteName && s.siteName !== ar.brand.full ? { line1: s.siteName, line2: '', full: s.siteName, logo: s.logo } : { ...ar.brand, logo: s.logo },
    ui: { ...ar.ui, switchLangHref: s.language === 'ar' ? '' : ar.ui.switchLangHref },
    contact: {
      ...ar.contact,
      email: s.email,
      phone: s.phone,
      phoneHref: telHref(s.phone),
      address: s.address,
      mapHref: place ? `https://www.openstreetmap.org/?mlat=${s.mapLat}&mlon=${s.mapLng}#map=15/${s.mapLat}/${s.mapLng}` : '',
      facebook: safeHref(s.facebook),
      youtube: safeHref(s.youtube),
      x: safeHref(s.x),
      followNote: s.followNote,
      rights: s.rights,
    },
  }
}

/** Replaces every public page while the site is closed. */
export function Closed({ t, site }: { t: Content; site: SiteInfo }) {
  const en = t.locale === 'en'
  const title = en ? 'The website is closed for maintenance' : 'الموقع مغلق مؤقتًا للصيانة'
  const { phone, phoneHref, email } = t.contact
  useEffect(() => {
    document.title = `${title} | ${t.brand.full}`
    setRobots(IS_DEMO || !site.indexing)
  }, [title, t.brand.full, site.indexing])
  return (
    <main className="site-closed">
      <img src={t.brand.logo || '/brand/logo-mark-160.png'} alt="" width="72" height="72" />
      <p className="site-closed-name" translate="no">{t.brand.full}</p>
      <h1>{title}</h1>
      <p>{en ? 'Please come back later.' : site.maintenanceMessage || 'عد إلينا لاحقًا.'}</p>
      {phone || email ? (
        <ul>
          {phone ? (
            <li>
              <a href={phoneHref} dir="ltr">
                {phone}
              </a>
            </li>
          ) : null}
          {email ? (
            <li>
              <a href={`mailto:${email}`}>{email}</a>
            </li>
          ) : null}
        </ul>
      ) : null}
    </main>
  )
}
