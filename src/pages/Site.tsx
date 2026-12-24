import { useCallback, useEffect, useRef, useState } from 'react'
import Footer from '../components/Footer'
import Header from '../components/Header'
import Menu from '../components/Menu'
import ar from '../content/ar'
import { api } from '../cms/api'
import { useQuery, useRoute } from '../cms/hooks'
import { Closed, menuNav, setIcon, SiteCtx, siteContent, useSiteLoad } from '../cms/site'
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

export default function Site() {
  const { parts, query, path } = useRoute()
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

  const [section = 'news', slug] = parts
  const site = useSiteLoad()
  const menus = useQuery(api.public.menus, 'menus')
  useEffect(() => setIcon(site?.favicon ?? ''), [site])
  if (site === undefined)
    return (
      <main className="pg-main">
        <div className="shell">
          <Loading />
        </div>
      </main>
    )
  const base = siteContent(site)
  const home = section === 'home-preview'
  const preview = query.get('preview') === '1'
  // Staff keep their previews while the site is closed; the server shows those only to a signed-in member.
  const draft = home ? query.get('live') !== '1' : preview && !!slug
  if (site?.maintenance && !draft) return <Closed t={base} site={site} />
  if (home)
    return (
      <SiteCtx value={site}>
        <HomePreview />
      </SiteCtx>
    )
  const t = { ...base, homeHref: '/', nav, footerNav: menus.data ? menuNav(menus.data.footer, true) : undefined, ui: { ...base.ui, headerCta: 'أرسل رسالة', headerCtaHref: '#/contact' } }
  const key = `${section}/${slug}`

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
      <a className="skip-link" href="#main">
        {ar.skip}
      </a>
      <Header t={t} menuOpen={menuOpen} onToggleMenu={() => setMenuOpen((o) => !o)} />
      <Menu t={t} open={menuOpen} onClose={closeMenu} />
      <main id="main" ref={main} tabIndex={-1} inert={menuOpen} className="pg-main">
        <div className="shell" id="home">
          {preview ? <p className="pg-demo">معاينة: هذا المحتوى لم يُنشر بعد.</p> : <DemoNote />}
          {page}
        </div>
      </main>
      <Footer t={t} inert={menuOpen} />
    </SiteCtx>
  )
}
