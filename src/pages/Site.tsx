import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Footer from '../components/Footer'
import Header from '../components/Header'
import Menu from '../components/Menu'
import { api } from '../cms/api'
import { useQuery, useRoute } from '../cms/hooks'
import { LangCtx } from '../cms/lang'
import { Closed, menuNav, setIcon, SiteCtx, siteContent, useSiteLoad } from '../cms/site'
import type { Lang } from '../cms/types'
import Contact from './Contact'
import HomePreview from './HomePreview'
import { DocumentsList, NewsList, ProjectsList, Search } from './Lists'
import { ItemPage } from './Item'
import { DemoNote, Loading, NotFound } from './shared'

const nav = [
  { id: 'home', label: 'الرئيسية', hint: 'مدخل الموقع', href: '/' },
  { id: 'news', label: 'الأخبار', hint: 'من الميدان والمكاتب', href: '#/news' },
  { id: 'posts', label: 'المنشورات', hint: 'إعلانات الإدارات والمكاتب', href: '#/posts' },
  { id: 'projects', label: 'المشاريع', hint: 'حفر وصيانة في المدن', href: '#/projects' },
  { id: 'documents', label: 'القرارات والوثائق', hint: 'قرارات وعطاءات ونماذج', href: '#/documents' },
  { id: 'search', label: 'البحث', hint: 'في كل المحتوى المنشور', href: '#/search' },
  { id: 'contact', label: 'تواصل معنا', hint: 'رسالة أو شكوى ومتابعتها', href: '#/contact' },
]

const navEn = [
  { id: 'home', label: 'Home', hint: 'Start of the site', href: '/en/' },
  { id: 'news', label: 'News', hint: 'From the field and offices', href: '#/en/news' },
  { id: 'posts', label: 'Posts', hint: 'Announcements from departments', href: '#/en/posts' },
  { id: 'projects', label: 'Projects', hint: 'Drilling and repair across towns', href: '#/en/projects' },
  { id: 'documents', label: 'Decisions and documents', hint: 'Decisions, tenders and forms', href: '#/en/documents' },
  { id: 'search', label: 'Search', hint: 'All published content', href: '#/en/search' },
  { id: 'contact', label: 'Contact', hint: 'Messages, complaints and follow-up', href: '#/en/contact' },
]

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
  const other = site?.en && base.ui.switchLangHref ? `#/en${here}` : base.ui.switchLangHref
  const t = english
    ? {
        ...base,
        homeHref: '/en/',
        nav: navEn,
        footerNav: footer?.length ? menuNav(footer, true, lang) : undefined,
        ui: { ...base.ui, headerCta: 'Send a message', headerCtaHref: '#/en/contact', switchLangHref: `#${here}` },
      }
    : { ...base, homeHref: '/', nav, footerNav: footer ? menuNav(footer, true) : undefined, ui: { ...base.ui, headerCta: 'أرسل رسالة', headerCtaHref: '#/contact', switchLangHref: other } }
  const key = `${section}/${slug}/${lang}`

  let page = <NotFound key={path} />
  if (slug && (section === 'news' || section === 'posts' || section === 'projects' || section === 'pages' || section === 'documents'))
    page = <ItemPage key={key} type={section} slug={slug} preview={preview} />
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
