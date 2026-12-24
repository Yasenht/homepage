import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Footer from '../components/Footer'
import Header from '../components/Header'
import Menu from '../components/Menu'
import { api } from '../cms/api'
import { useQuery, useRoute } from '../cms/hooks'
import { LangCtx } from '../cms/lang'
import { Closed, innerPages, menuNav, setIcon, SiteCtx, siteContent, sitePages, staffPages, useSiteLoad } from '../cms/site'
import type { Lang } from '../cms/types'
import Contact from './Contact'
import HomePreview from './HomePreview'
import { DocumentsList, NewsList, ProjectsList, Search } from './Lists'
import { ItemPage } from './Item'
import { LocationPage, ServicePage } from './Place'
import { DemoNote, Loading, NotFound } from './shared'

const nav = [{ id: 'home', label: 'الرئيسية', hint: 'مدخل الموقع', href: '/' }, ...innerPages(true, 'ar')]
const navEn = [{ id: 'home', label: 'Home', hint: 'Start of the site', href: '/en/' }, ...innerPages(true, 'en')]

export default function Site() {
  const { parts: all, query, path } = useRoute()
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
    main.current?.focus({ preventScroll: true })
  }, [path])

  const english = all[0] === 'en'
  const lang: Lang = english ? 'en' : 'ar'
  const parts = english ? all.slice(1) : all
  const [section = 'news', slug] = parts
  const home = section === 'home-preview'
  useLayoutEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = english ? 'ltr' : 'rtl'
  }, [lang, english])
  const site = useSiteLoad()
  const menus = useQuery(() => api.public.menus(lang), `menus/${lang}`)
  const written = useQuery(() => staffPages(lang), `pages/${lang}`)
  useEffect(() => setIcon(site?.favicon ?? ''), [site])
  if (site === undefined)
    return (
      <main className="pg-main">
        <div className="shell">
          <Loading />
        </div>
      </main>
    )
  const base = siteContent(site, lang)
  const preview = query.get('preview') === '1'
  // Staff keep their previews while the site is closed; the server shows those only to a signed-in member.
  const draft = home ? query.get('live') !== '1' : preview && !!slug
  if (site?.maintenance && !draft) return <Closed t={base} site={site} />
  if (home)
    return (
      <SiteCtx value={site}>
        <LangCtx value={lang}>
          <HomePreview />
        </LangCtx>
      </SiteCtx>
    )
  const footer = menus.data?.footer
  const here = `/${parts.map(encodeURIComponent).join('/')}`
  // Until the server knows English content, only the English homepage exists.
  // Each side has its own list of services, so an address of one means nothing in the other.
  const list = section === 'services'
  const other = site?.en && base.ui.switchLangHref && !list ? `#/en${here}` : base.ui.switchLangHref && `${base.ui.switchLangHref}${list ? '#services' : ''}`
  const pages = sitePages(written.data ?? [], true, lang)
  const t = english
    ? {
        ...base,
        homeHref: '/en/',
        nav: navEn,
        pages,
        footerNav: footer?.length ? menuNav(footer, true, lang) : undefined,
        ui: { ...base.ui, headerCta: 'Send a message', headerCtaHref: '#/en/contact', switchLangHref: list ? '/#services' : `#${here}` },
      }
    : { ...base, homeHref: '/', nav, pages, footerNav: footer ? menuNav(footer, true) : undefined, ui: { ...base.ui, headerCta: 'أرسل رسالة', headerCtaHref: '#/contact', switchLangHref: other } }
  const key = `${section}/${slug}/${lang}`

  let page = <NotFound key={path} />
  if (slug && (section === 'news' || section === 'posts' || section === 'projects' || section === 'pages' || section === 'documents'))
    page = <ItemPage key={key} type={section} slug={slug} preview={preview} />
  else if (slug && section === 'services') page = <ServicePage key={key} id={slug} preview={preview} />
  else if (slug && section === 'branches') page = <LocationPage key={key} id={slug} />
  else if (section === 'news' || section === 'posts') page = <NewsList key={section} type={section} />
  else if (section === 'projects') page = <ProjectsList />
  else if (section === 'documents') page = <DocumentsList />
  else if (section === 'search') page = <Search />
  else if (section === 'contact') page = <Contact />

  return (
    <SiteCtx value={site}>
    <LangCtx value={lang}>
      <a className="skip-link" href="#main">
        {t.skip}
      </a>
      <Header t={t} menuOpen={menuOpen} onToggleMenu={() => setMenuOpen((o) => !o)} />
      <Menu t={t} open={menuOpen} onClose={closeMenu} />
      <main id="main" ref={main} tabIndex={-1} inert={menuOpen} className="pg-main">
        <div className="shell" id="home">
          {preview ? <p className="pg-demo">{english ? 'Preview: this content is not published yet.' : 'معاينة: هذا المحتوى لم يُنشر بعد.'}</p> : <DemoNote />}
          {/* Another language is another page: nothing loaded for the first one may stay. */}
          <Fragment key={lang}>{page}</Fragment>
        </div>
      </main>
      <Footer t={t} inert={menuOpen} />
    </LangCtx>
    </SiteCtx>
  )
}
