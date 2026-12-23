import type { ReactNode } from 'react'
import App from '../App'
import { Accented, Eyebrow } from '../components/ui'
import { api } from '../cms/api'
import { Picture, type MediaMap } from '../cms/Blocks'
import { fmtDate, safeHref, thumbnail } from '../cms/format'
import { useQuery, useRoute } from '../cms/hooks'
import { siteContent, useHead, useSite, type SiteInfo } from '../cms/site'
import type { HomeConfig, HomeSection, PublicItem } from '../cms/types'
import type { Content, Project } from '../content/types'
import { NewsRow } from './Lists'
import { covers, Loading, PageProblem, toMap } from './shared'

/** Picks the section's items: chosen ones in order, or the latest. Anything no longer public drops out. */
async function itemsFor(s: HomeSection | undefined, type: 'news' | 'projects') {
  if (!s?.visible) return []
  const q = s.mode === 'manual' ? { ids: s.itemIds.join(',') || 'none', limit: 12 } : { limit: s.count, ...(type === 'news' ? { onHome: true } : {}) }
  return (await api.public.list(type, q)).results
}

async function load(preview: boolean) {
  const home = await api.public.home(preview)
  const by = (id: string) => home.sections.find((s) => s.id === id)
  const [projects, news, breaking, menus] = await Promise.all([
    itemsFor(by('projects'), 'projects'),
    itemsFor(by('news'), 'news'),
    api.public.list('news', { breaking: true, limit: 1 }),
    api.public.menus(),
  ])
  const ids = [
    home.hero.workerId,
    home.hero.waterId,
    home.hero.rigId,
    ...home.sections.flatMap((s) => s.entries.map((e) => e.mediaId)),
    ...projects.flatMap((p) => p.fields.blocks.flatMap((b) => (b.type === 'gallery' ? b.mediaIds : []))),
  ].filter(Boolean)
  const media = { ...toMap(await api.public.media([...new Set(ids)])), ...(await covers(news)) }
  return { home, projects, news, breaking: breaking.results[0], menus, media }
}

function toProject(x: PublicItem, media: MediaMap): Project {
  const p = x.fields.project!
  const photos = x.fields.blocks
    .flatMap((b) => (b.type === 'gallery' ? b.mediaIds : []))
    .slice(0, 6)
    .flatMap((i) => (media[i] ? [{ src: thumbnail(media[i], 480), alt: media[i].alt }] : []))
  return {
    id: x.id,
    kind: p.kind,
    title: x.fields.title,
    place: p.location.name || p.city,
    date: x.publishedAt.slice(0, 10),
    summary: x.fields.summary,
    sites: p.sites.length ? p.sites.map((s) => ({ name: s.name, code: s.code || undefined })) : undefined,
    sitesLabel: 'المواقع',
    photos: photos.length ? photos : undefined,
    source: `/pages/#/projects/${encodeURIComponent(x.fields.slug)}`,
    sourceLabel: 'تفاصيل المشروع',
  }
}

function toContent(d: Awaited<ReturnType<typeof load>>, site: SiteInfo | null): Content {
  const { home, menus, media } = d
  const base = siteContent(site)
  const h = home.hero
  const by = (id: string) => home.sections.find((x) => x.id === id)!
  const heads = (id: string) => {
    const { label, titleBefore, titleAccent, titleAfter, intro } = by(id)
    return { label, titleBefore, titleAccent, titleAfter, intro }
  }
  const src = (id: string, fallback: string) => (media[id] ? thumbnail(media[id], 1200) : '') || fallback
  return {
    ...base,
    nav: menus.header.filter((l) => l.visible).map((l) => ({ id: l.id, label: l.label, hint: l.hint, href: safeHref(l.href) })),
    hero: {
      ...base.hero,
      ...h,
      primary: h.primaryLabel,
      secondary: h.secondaryLabel,
      primaryHref: safeHref(h.primaryHref),
      secondaryHref: safeHref(h.secondaryHref),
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
      items: by('services').entries.map((e) => ({ title: e.title, body: e.body, tags: e.extra.split('،').map((x) => x.trim()).filter(Boolean) })),
    },
    projects: { ...heads('projects'), items: d.projects.map((p) => toProject(p, media)) },
    process: { ...heads('process'), steps: by('process').entries.map((e) => ({ title: e.title, body: e.body, example: e.extra })) },
  }
}

function Frame({ s, n, children }: { s: HomeSection; n: number; children: ReactNode }) {
  return (
    <section id={s.id} className="section" aria-labelledby={`${s.id}-title`}>
      <div className="shell">
        <div className="section-head">
          <div>
            <Eyebrow n={n}>{s.label}</Eyebrow>
            <h2 id={`${s.id}-title`} className="h2">
              <Accented before={s.titleBefore} accent={s.titleAccent} after={s.titleAfter} />
            </h2>
          </div>
          {s.intro ? <p className="section-intro">{s.intro}</p> : null}
        </div>
        {children}
      </div>
    </section>
  )
}

function body(s: HomeSection, d: Awaited<ReturnType<typeof load>>): ReactNode {
  const { media, news } = d
  switch (s.id) {
    case 'news':
      return news.length ? (
        <div className="pg-rows">
          {news.map((x) => (
            <NewsRow key={x.id} x={x} media={media} />
          ))}
        </div>
      ) : null
    case 'quicklinks':
      return s.entries.length ? (
        <ul className="pg-links">
          {s.entries.map((e) => (
            <li key={e.id}>
              <a href={safeHref(e.extra) || undefined}>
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
              <a href={safeHref(e.extra) || undefined}>{media[e.mediaId] ? <Picture media={media[e.mediaId]} /> : e.title}</a>
            </li>
          ))}
        </ul>
      ) : null
    default:
      return null
  }
}

/** Sections with nothing to show are left out, so visitors never meet an empty heading. */
function visibleSections(home: HomeConfig, d: Awaited<ReturnType<typeof load>>) {
  return home.sections.filter((s) => {
    if (!s.visible) return false
    if (s.id === 'projects') return d.projects.length > 0
    if (['about', 'services', 'process'].includes(s.id)) return s.entries.length > 0
    return body(s, d) !== null
  })
}

function HomeHead({ live }: { live: boolean }) {
  useHead({ noindex: !live })
  return null
}

export default function HomePreview() {
  const { query } = useRoute()
  const site = useSite()
  const live = query.get('live') === '1'
  const { data, error, reload } = useQuery(() => load(!live), String(live))
  if (error) return <PageProblem error={error} retry={reload} />
  if (!data) return <Loading />
  const sections = visibleSections(data.home, data)
  return (
    <>
      <HomeHead live={live} />
      {data.breaking ? (
        <p className="pg-breaking">
          <strong>عاجل</strong>
          <a href={`/pages/#/news/${encodeURIComponent(data.breaking.fields.slug)}`}>{data.breaking.fields.title}</a>
          <time dateTime={data.breaking.publishedAt}>{fmtDate(data.breaking.publishedAt)}</time>
        </p>
      ) : null}
      <App
        t={toContent(data, site)}
        order={sections.map((s) => s.id)}
        extra={Object.fromEntries(
          sections.map((s) => [
            s.id,
            (n: number) => (
              <Frame s={s} n={n}>
                {body(s, data)}
              </Frame>
            ),
          ]),
        )}
      />
    </>
  )
}
