/** What the dashboard settings change on the public site: names, icon, search tags, contact lines and the maintenance screen. */
import { createContext, useContext, useEffect, useState } from 'react'
import ar from '../content/ar'
import en from '../content/en'
import type { Content, NavItem } from '../content/types'
import { api } from './api'
import { safeHref, thumbnail } from './format'
import { IS_DEMO } from './http'
import { inLang, only } from './english'
import { innerBase, useLang } from './lang'
import type { Lang, MenuLink, PublicItem, PublicSettings } from './types'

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
  const english = useLang() === 'en'
  useEffect(() => {
    const s = english ? site?.en : site
    const name = s?.siteName || (english ? en : ar).brand.full
    document.title = title ? `${title} | ${name}` : s?.seoTitle || name
    setDescription(description || s?.seoDescription || s?.siteDescription || (english ? en : ar).hero.lead)
    setRobots(IS_DEMO || noindex || site?.indexing === false)
  }, [site, english, title, description, noindex])
}

/** Staff write one address for both places: `#about` is a section of the homepage, `#/news` an inner page. */
export function siteHref(href: string, inner = false, lang: Lang = 'ar') {
  const v = safeHref(href)
  if (v.startsWith('#/')) {
    const page = v.startsWith('#/en/') ? v : `${innerBase(lang)}${v.slice(1)}`
    return inner ? page : `/pages/${page}`
  }
  return inner && v.startsWith('#') ? `${lang === 'en' ? '/en/' : '/'}${v}` : v
}

export const menuNav = (links: MenuLink[], inner = false, lang: Lang = 'ar'): NavItem[] =>
  links.filter((l) => l.visible).map((l) => ({ id: l.id, label: l.label, hint: l.hint, href: siteHref(l.href, inner, lang) }))

const PAGES: [id: string, label: string, hint: string, labelEn: string, hintEn: string][] = [
  ['news', 'الأخبار', 'من الميدان والمكاتب', 'News', 'From the field and offices'],
  ['posts', 'المنشورات', 'إعلانات الإدارات والمكاتب', 'Posts', 'Announcements from departments'],
  ['projects', 'المشاريع', 'حفر وصيانة في المدن', 'Projects', 'Drilling and repair across towns'],
  ['documents', 'القرارات والوثائق', 'قرارات وعطاءات ونماذج', 'Decisions and documents', 'Decisions, tenders and forms'],
  ['search', 'البحث', 'في كل المحتوى المنشور', 'Search', 'All published content'],
  ['contact', 'تواصل معنا', 'رسالة أو شكوى ومتابعتها', 'Contact', 'Messages, complaints and follow-up'],
]
/** The inner pages every site has. */
export const innerPages = (inner: boolean, lang: Lang): NavItem[] =>
  PAGES.map(([id, label, hint, labelEn, hintEn]) => ({ id, label: lang === 'en' ? labelEn : label, hint: lang === 'en' ? hintEn : hint, href: siteHref(`#/${id}`, inner, lang) }))
/** Pages staff wrote, such as the organisation chart. Publishing one is enough to make it reachable. */
export const staffPages = async (lang: Lang) => inLang((await api.public.list('pages', { limit: 8, ...only(lang) })).results, lang)
/** On the homepage the contact form needs a name of its own: "contact" there is the footer. */
export const sitePages = (written: PublicItem[], inner: boolean, lang: Lang): NavItem[] => [
  ...innerPages(inner, lang).map((p) => (p.id === 'contact' ? { ...p, label: lang === 'en' ? 'Messages and complaints' : 'الرسائل والشكاوى' } : p)),
  ...written.map((x) => ({ id: x.id, label: x.fields.title, hint: '', href: siteHref(`#/pages/${encodeURIComponent(x.fields.slug)}`, inner, lang) })),
]

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`

/** The built-in text with what the settings replace. English sentences nobody has written yet keep the built-in ones. */
export function siteContent(s: SiteInfo | null, lang: Lang = 'ar'): Content {
  if (!s) return lang === 'en' ? en : ar
  const place = s.mapLat !== null && s.mapLng !== null
  const reach = {
    email: s.email,
    phone: s.phone,
    phoneHref: telHref(s.phone),
    mapHref: place ? `https://www.openstreetmap.org/?mlat=${s.mapLat}&mlon=${s.mapLng}#map=15/${s.mapLat}/${s.mapLng}` : '',
    facebook: safeHref(s.facebook),
    youtube: safeHref(s.youtube),
    x: safeHref(s.x),
  }
  if (lang === 'en') {
    const { siteName, address, followNote, rights } = s.en ?? {}
    return {
      ...en,
      brand: siteName && siteName !== en.brand.full ? { line1: siteName, line2: '', full: siteName, logo: s.logo } : { ...en.brand, logo: s.logo },
      contact: { ...en.contact, ...reach, address: address || en.contact.address, followNote: followNote || en.contact.followNote, rights: rights || en.contact.rights },
    }
  }
  return {
    ...ar,
    brand: s.siteName && s.siteName !== ar.brand.full ? { line1: s.siteName, line2: '', full: s.siteName, logo: s.logo } : { ...ar.brand, logo: s.logo },
    ui: { ...ar.ui, switchLangHref: s.language === 'ar' ? '' : ar.ui.switchLangHref },
    contact: {
      ...ar.contact,
      ...reach,
      address: s.address,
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
      <p>{en ? site.en?.maintenanceMessage || 'Please come back later.' : site.maintenanceMessage || 'عد إلينا لاحقًا.'}</p>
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
