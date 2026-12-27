import type { ReactNode } from 'react'
import App from '../App'
import { Accented, Eyebrow } from '../components/ui'
import Branches from '../branches/Branches'
import { api } from '../cms/api'
import { Picture, type MediaMap } from '../cms/Blocks'
import { branchesIn } from '../cms/branches'
import { fmtDate, thumbnail } from '../cms/format'
import { useQuery, useRoute } from '../cms/hooks'
import { englishHome, HOME_SECTION_EN, inLang, mediaIn, only } from '../cms/english'
import { HOME_SECTION } from '../cms/labels'
import { innerBase, LangCtx, useBase, useLang, useSay } from '../cms/lang'
import { ApiError } from '../cms/http'
import { menuNav, siteContent, siteHref, sitePages, staffPages, useHead, useSite, type SiteInfo } from '../cms/site'
import type { HomeConfig, HomeEntry, HomeSection, Lang, Menus, PublicItem } from '../cms/types'
import type { Content, NavItem, Project } from '../content/types'
import { NewsRow } from './Lists'
import { covers, Loading, PageProblem, toMap } from './shared'

/** Picks the section's items: chosen ones in order, or the latest. Anything no longer public drops out. */
async function itemsFor(s: HomeSection | undefined, type: 'news' | 'posts' | 'projects', lang: Lang) {
  if (!s?.visible) return []
  const q = s.mode === 'manual' ? { ids: s.itemIds.join(',') || 'none', limit: 12 } : { limit: s.count, ...(type === 'news' ? { onHome: true } : {}) }
  return inLang((await api.public.list(type, { ...q, ...only(lang) })).results, lang)
}

/** What is new: news and posts together, pinned first and then by date. Staff who choose by hand choose from the news. */
async function latest(s: HomeSection | undefined, lang: Lang) {
  if (!s || s.mode === 'manual') return itemsFor(s, 'news', lang)
  const both = (await Promise.all([itemsFor(s, 'news', lang), itemsFor(s, 'posts', lang)])).flat()
  return both.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt)).slice(0, s.count)
}

/** Until staff publish the English homepage, its built-in text shows, with the news and projects of the day. */
export const homeConfig = (preview: boolean, lang: Lang) =>
  api.public.home(preview, lang).catch((e: unknown) => {
    if (lang === 'en' && !preview && e instanceof ApiError && e.status === 404) return englishHome()
    throw e
  })

const BUILT_IN = ['about', 'services', 'projects', 'process']

const NO_MENUS: Menus = { header: [], footer: [] }

export async function loadHome(preview: boolean, lang: Lang) {
  let partial: ApiError | undefined
  /** One part that fails must not take the page down, nor pass for an empty one: `partial` tells that something is missing. */
  const or = <T,>(p: Promise<T>, instead: T) =>
    p.catch((e: unknown) => {
      if (!(e instanceof ApiError)) throw e
      if (e.status !== 404) partial = e
      return instead
    })
  // Started together: visitors wait for all of them.
  const rest = Promise.all([
    or(api.public.list('news', { breaking: true, limit: 1, ...only(lang) }).then((x) => x.results), []),
    or(api.public.menus(lang), NO_MENUS),
    or(staffPages(lang), []),
    or(api.public.branches(), []),
  ])
  rest.catch(() => {})
  const home = await homeConfig(preview, lang)
  if (!BUILT_IN.every((id) => home.sections.some((s) => s.id === id))) throw new Error('Incomplete homepage')
  const by = (id: string) => home.sections.find((s) => s.id === id)
  const [projects, news, [breaking, menus, written, offices]] = await Promise.all([or(itemsFor(by('projects'), 'projects', lang), []), or(latest(by('news'), lang), []), rest])
  const ids = [
    home.hero.workerId,
    home.hero.waterId,
    home.hero.rigId,
    ...home.sections.flatMap((s) => s.entries.map((e) => e.mediaId)),
    ...projects.flatMap((p) => p.fields.blocks.flatMap((b) => (b.type === 'gallery' ? b.mediaIds : []))),
  ].filter(Boolean)
  const [own, newsCovers] = await Promise.all([or(api.public.media([...new Set(ids)]), []), or(covers(news), {})])
  const media = { ...toMap(own), ...newsCovers }
  return { preview, home, projects, news, breaking: inLang(breaking, lang)[0], menus, written, branches: branchesIn(offices, lang), media: mediaIn(media, lang), partial }
}

function toProject(x: PublicItem, media: MediaMap, lang: Lang): Project {
  const en = lang === 'en'
  const p = x.fields.project!
  const photos = x.fields.blocks
    .flatMap((b) => (b.type === 'gallery' ? b.mediaIds : []))
    .slice(0, 6)
    .flatMap((i) => (media[i] ? [{ src: thumbnail(media[i], 480), alt: media[i].alt || (en ? x.fields.title : '') }] : []))
  return {
    id: x.id,
    kind: p.kind,
    title: x.fields.title,
    place: p.location.name || p.city,
    date: x.publishedAt.slice(0, 10),
    summary: x.fields.summary,
    sites: p.sites.length ? p.sites.map((s) => ({ name: s.name, code: s.code || undefined })) : undefined,
    sitesLabel: en ? 'Sites' : 'المواقع',
    photos: photos.length ? photos : undefined,
    source: `/pages/${innerBase(lang)}/projects/${encodeURIComponent(x.fields.slug)}`,
    sourceLabel: en ? 'Project details' : 'تفاصيل المشروع',
  }
}

export const tagsOf = (e: HomeEntry, lang: Lang) => e.extra.split(lang === 'en' ? /[،,]/ : '،').map((x) => x.trim()).filter(Boolean)

function toContent(d: Awaited<ReturnType<typeof loadHome>>, site: SiteInfo | null, lang: Lang): Content {
  const { home, menus, media } = d
  const en = lang === 'en'
  const base = siteContent(site, lang)
  const h = home.hero
  const by = (id: string) => home.sections.find((x) => x.id === id)!
  const heads = (id: string) => {
    const { label, titleBefore, titleAccent, titleAfter, intro } = by(id)
    return { label, titleBefore, titleAccent, titleAfter, intro }
  }
  const src = (id: string, fallback: string) => (media[id] ? thumbnail(media[id], 1200) : '') || fallback
  return {
    ...base,
    pages: [...(d.branches.length ? [{ id: 'branches', label: en ? 'Our service locations' : 'مواقع خدماتنا', hint: '', href: '#branches' }] : []), ...sitePages(d.written, false, lang)],
    nav: en && !menus.header.length ? base.nav : menuNav(menus.header, false, lang),
    footerNav: en && !menus.footer.length ? undefined : menuNav(menus.footer, false, lang),
    hero: {
      ...base.hero,
      ...h,
      primary: h.primaryLabel,
      secondary: h.secondaryLabel,
      primaryHref: siteHref(h.primaryHref, false, lang),
      secondaryHref: siteHref(h.secondaryHref, false, lang),
      photoSrcs: {
        worker: src(h.workerId, '/images/worker.jpg'),
        water: src(h.waterId, '/images/water-pipe.jpg'),
        rig: src(h.rigId, '/images/rig-mountain.jpg'),
      },
      photoAlts: {
        worker: media[h.workerId]?.alt ?? base.hero.photoAlts.worker,
        water: media[h.waterId]?.alt ?? base.hero.photoAlts.water,
        rig: media[h.rigId]?.alt ?? base.hero.photoAlts.rig,
      },
    },
    about: {
      label: by('about').label,
      statement: by('about').intro,
      accentWord: by('about').titleAccent,
      cells: by('about').entries.map((e) => ({ title: e.title, body: e.body })),
    },
    services: {
      ...heads('services'),
      items: by('services').entries.map((e) => ({ title: e.title, body: e.body, tags: tagsOf(e, lang), href: siteHref(`#/services/${encodeURIComponent(e.id)}${d.preview ? '?preview=1' : ''}`, false, lang) })),
    },
    projects: { ...heads('projects'), items: d.projects.length ? d.projects.map((p) => toProject(p, media, lang)) : base.projects.items, more: d.projects.length ? { label: en ? 'All projects' : 'كل المشاريع', href: siteHref('#/projects', false, lang) } : undefined },
    process: { ...heads('process'), steps: by('process').entries.map((e) => ({ title: e.title, body: e.body, example: e.extra })) },
  }
}

function Frame({ s, n, children }: { s: HomeSection; n: number; children: ReactNode }) {
  const names = useLang() === 'en' ? HOME_SECTION_EN : HOME_SECTION
  const name = s.label || names[s.id]
  return (
    <section id={s.id} className="section" aria-labelledby={`${s.id}-title`}>
      <div className="shell">
        <div className="section-head">
          <div>
            <Eyebrow n={n}>{name}</Eyebrow>
            <h2 id={`${s.id}-title`} className="h2">
              {s.titleBefore || s.titleAccent || s.titleAfter ? <Accented before={s.titleBefore} accent={s.titleAccent} after={s.titleAfter} /> : name}
            </h2>
          </div>
          {s.intro ? <p className="section-intro">{s.intro}</p> : null}
        </div>
        {children}
      </div>
    </section>
  )
}

function body(s: HomeSection, d: Awaited<ReturnType<typeof loadHome>>, lang: Lang): ReactNode {
  const { media, news } = d
  switch (s.id) {
    case 'news':
      return news.length ? (
        <>
          <div className="pg-rows">
            {news.map((x) => (
              <NewsRow key={x.id} x={x} media={media} category={x.type === 'posts' ? (lang === 'en' ? 'Post' : 'منشور') : undefined} />
            ))}
          </div>
          <p className="pg-both">
            <a className="pg-btn" href={siteHref('#/news', false, lang)}>
              {lang === 'en' ? 'All news' : 'كل الأخبار'}
            </a>
            <a className="pg-btn" href={siteHref('#/posts', false, lang)}>
              {lang === 'en' ? 'All posts' : 'كل المنشورات'}
            </a>
          </p>
        </>
      ) : null
    case 'quicklinks':
      return s.entries.length ? (
        <ul className="pg-links">
          {s.entries.map((e) => (
            <li key={e.id}>
              <a href={siteHref(e.extra, false, lang) || undefined}>
                <strong>{e.title}</strong>
                <span>{e.body}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null
    case 'stats':
      return s.entries.length ? (
        <dl className="pg-stats">
          {s.entries.map((e) => (
            <div key={e.id}>
              <dt>{e.body}</dt>
              <dd>{e.title}</dd>
              {e.extra ? <dd className="pg-stats-src">{e.extra}</dd> : null}
            </div>
          ))}
        </dl>
      ) : null
    case 'gallery': {
      const pics = s.entries.filter((e) => media[e.mediaId])
      return pics.length ? (
        <ul className="blk-gallery">
          {pics.map((e) => (
            <li key={e.id}>
              <Picture media={media[e.mediaId]} />
            </li>
          ))}
        </ul>
      ) : null
    }
    case 'partners':
      return s.entries.length ? (
        <ul className="pg-partners">
          {s.entries.map((e) => (
            <li key={e.id}>
              <a href={siteHref(e.extra, false, lang) || undefined}>{media[e.mediaId] ? <Picture media={lang === 'en' ? { ...media[e.mediaId], alt: e.title } : media[e.mediaId]} /> : e.title}</a>
            </li>
          ))}
        </ul>
      ) : null
    default:
      return null
  }
}

/** Sections with nothing to show are left out, so visitors never meet an empty heading. */
function visibleSections(home: HomeConfig, d: Awaited<ReturnType<typeof loadHome>>) {
  return home.sections.filter((s) => {
    if (!s.visible) return false
    // Until the first project is published, the ones written into the page stay.
    if (s.id === 'projects') return d.projects.length > 0 || s.mode === 'auto'
    if (BUILT_IN.includes(s.id)) return s.entries.length > 0
    return body(s, d, 'ar') !== null
  })
}

function HomeHead({ live }: { live: boolean }) {
  useHead({ noindex: !live })
  return null
}

function Breaking({ x }: { x: PublicItem }) {
  const base = useBase()
  const lang = useLang()
  const say = useSay()
  return (
    <p className="pg-breaking">
      <strong>{say('عاجل', 'Breaking')}</strong>
      <a href={`/pages/${base}/news/${encodeURIComponent(x.fields.slug)}`}>{x.fields.title}</a>
      <time dateTime={x.publishedAt}>{fmtDate(x.publishedAt, lang)}</time>
    </p>
  )
}

/** Header, menu and footer links as the homepage shows them. */
function chrome(data: Awaited<ReturnType<typeof loadHome>>, site: SiteInfo | null, lang: Lang) {
  const sections = visibleSections(data.home, data)
  const content = toContent(data, site, lang)
  // A menu link to a section that is not on the page would lead nowhere.
  const leads = (l: NavItem) => {
    const id = l.href?.replace('#', '') ?? l.id
    if (id === 'branches' && (l.href ?? '#').startsWith('#')) return data.branches.length > 0
    return !((l.href ?? '#').startsWith('#') && id in HOME_SECTION) || sections.some((x) => x.id === id)
  }
  /** Fresh news gets a link in the header, unless staff already placed one or hid it. */
  const withNews = (nav: NavItem[]) => {
    if (!sections.some((s) => s.id === 'news') || data.menus.header.some((l) => ['#news', '#/news'].includes(l.href))) return nav
    const at = nav.findIndex((l) => (l.href ?? `#${l.id}`) === '#contact')
    const link = { id: 'news', label: lang === 'en' ? 'News' : 'الأخبار', hint: lang === 'en' ? 'Latest news and posts' : 'أحدث الأخبار والمنشورات', href: '#news' }
    return at < 0 ? [...nav, link] : nav.toSpliced(at, 0, link)
  }
  /** The same for buttons, which stay and lead to the full list instead. */
  const reach = (href = '#projects') => (['#projects', '#news'].includes(href) && !sections.some((x) => `#${x.id}` === href) ? siteHref(`#/${href.slice(1)}`, false, lang) : href)
  const t: Content = { ...content, ui: { ...content.ui, headerCtaHref: reach(content.ui.headerCtaHref) }, nav: withNews(content.nav.filter(leads)), footerNav: content.footerNav?.filter(leads) }
  return { sections, reach, t }
}

/** The same header, menu and footer for the inner pages. Without an answer both sides show the built-in links. */
export function innerContent(data: Awaited<ReturnType<typeof loadHome>> | null, site: SiteInfo | null, lang: Lang): Content {
  const base = siteContent(site, lang)
  const t = data ? chrome(data, site, lang).t : { ...base, pages: sitePages([], false, lang) }
  const home = lang === 'en' ? '/en/' : '/'
  // Sections are on the homepage only.
  const away = (href: string) => (href.startsWith('#') ? `${home}${href}` : href)
  const all = (nav: NavItem[]) => nav.map((l) => ({ ...l, href: away(l.href ?? `#${l.id}`) }))
  return { ...t, homeHref: home, nav: all(t.nav), footerNav: t.footerNav && all(t.footerNav), pages: t.pages && all(t.pages), ui: { ...t.ui, headerCtaHref: away(t.ui.headerCtaHref ?? '#projects') } }
}

/** The homepage as the dashboard describes it. */
export function ManagedHome({ data, site, lang }: { data: Awaited<ReturnType<typeof loadHome>>; site: SiteInfo | null; lang: Lang }) {
  const { sections, reach, t } = chrome(data, site, lang)
  const order = sections.map((s) => s.id as string)
  // Right below the services, or last when those are hidden.
  if (data.branches.length) order.splice(order.indexOf('services') + 1 || order.length, 0, 'branches')
  const hero = { ...t.hero, primaryHref: reach(t.hero.primaryHref), secondaryHref: reach(t.hero.secondaryHref ?? '#contact') }
  return (
    <LangCtx value={lang}>
      {data.breaking ? <Breaking x={data.breaking} /> : null}
      <App
        t={{ ...t, hero }}
        order={order}
        extra={{
          ...Object.fromEntries(
            sections.map((s) => [
              s.id,
              (n: number) => (
                <Frame s={s} n={n}>
                  {body(s, data, lang)}
                </Frame>
              ),
            ]),
          ),
          branches: (n) => <Branches branches={data.branches} lang={lang} n={n} logo={t.brand.logo || undefined} />,
        }}
      />
    </LangCtx>
  )
}

export default function HomePreview() {
  const { query } = useRoute()
  const site = useSite()
  const lang = useLang()
  const live = query.get('live') === '1'
  const { data, error, reload } = useQuery(async () => {
    const d = await loadHome(!live, lang)
    // Staff check their work here: better a clear message than a page with a part missing.
    if (d.partial) throw d.partial
    return d
  }, `${live}/${lang}`)
  if (error) return <PageProblem error={error} retry={reload} />
  if (!data) return <Loading />
  return (
    <>
      <HomeHead live={live} />
      <ManagedHome data={data} site={site} lang={lang} />
    </>
  )
}
