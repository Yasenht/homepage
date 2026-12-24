/** The page of one service, and the page of one place where services are given. */
import { useMemo, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import BranchMap from '../branches/BranchMap'
import '../branches/branches.css'
import { api } from '../cms/api'
import { Blocks, Picture, type MediaMap } from '../cms/Blocks'
import { branchesIn, directions, telHref } from '../cms/branches'
import { mediaIn } from '../cms/english'
import { useQuery } from '../cms/hooks'
import { useBase, useLang, useSay } from '../cms/lang'
import { siteHref, useHead, useSite } from '../cms/site'
import type { Branch, HomeConfig, HomeEntry, Lang } from '../cms/types'
import { Arrow } from '../components/ui'
import { homeConfig, tagsOf } from './HomePreview'
import { Loading, NotFound, PageProblem, toMap } from './shared'

const servicesOf = (home: HomeConfig, preview = false) => {
  const s = home.sections.find((x) => x.id === 'services')
  return s && (s.visible || preview) ? s.entries : []
}
const photos = async (ids: string[] = [], lang: Lang) => (ids.length ? mediaIn(toMap(await api.public.media(ids)), lang) : {})

function Back({ to, children }: { to: string; children: ReactNode }) {
  const lang = useLang()
  const Icon = lang === 'en' ? ArrowLeft : ArrowRight
  return (
    <a className="pg-back" href={siteHref(to, true, lang)}>
      <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      {children}
    </a>
  )
}

function Cover({ media, ids = [] }: { media: MediaMap; ids?: string[] }) {
  const first = ids.find((i) => media[i])
  const say = useSay()
  return first ? (
    <figure className="pg-cover">
      <Picture media={media[first]} eager size={1200} />
      {media[first].credit ? (
        <figcaption>
          {say('الصورة:', 'Photo:')} {media[first].credit}
        </figcaption>
      ) : null}
    </figure>
  ) : null
}

/** The photos after the first, which stands on top of the page. */
function Photos({ media, ids = [] }: { media: MediaMap; ids?: string[] }) {
  const say = useSay()
  const rest = ids.filter((i) => media[i]).slice(1)
  return rest.length ? (
    <section>
      <h2>{say('الصور', 'Photos')}</h2>
      <Blocks blocks={[{ id: 'photos', type: 'gallery', mediaIds: rest }]} media={media} />
    </section>
  ) : null
}

const Text = ({ children }: { children?: string }) =>
  children?.trim()
    ? children
        .trim()
        .split(/\n\s*\n/)
        .map((p, i) => (
          <p key={i} className="pg-pre">
            {p}
          </p>
        ))
    : null

function Links({ rows }: { rows: { href: string; title: string; note?: string }[] }) {
  const lang = useLang()
  return (
    <ul className="pg-go">
      {rows.map((x) => (
        <li key={x.href}>
          <a href={x.href}>
            <span>
              <strong>{x.title}</strong>
              {x.note ? <small>{x.note}</small> : null}
            </span>
            <Arrow dir={lang === 'en' ? 'ltr' : 'rtl'} />
          </a>
        </li>
      ))}
    </ul>
  )
}

export function ServicePage({ id, preview }: { id: string; preview: boolean }) {
  const lang = useLang()
  const { data, error, reload } = useQuery(async () => {
    const [home, all] = await Promise.all([homeConfig(preview, lang), api.public.branches().catch(() => [])])
    const services = servicesOf(home, preview)
    const e = services.find((x) => x.id === id)
    return { e, others: services.filter((x) => x !== e), branches: branchesIn(all, lang).filter((b) => e?.branchIds?.includes(b.id)), media: await photos(e?.mediaIds, lang) }
  }, `service/${id}/${preview}/${lang}`)
  if (error) return <PageProblem error={error} retry={reload} />
  if (!data) return <Loading />
  const { e, ...rest } = data
  return e ? <Service e={e} preview={preview} {...rest} /> : <NotFound />
}

function Service({ e, others, branches, media, preview }: { e: HomeEntry; others: HomeEntry[]; branches: Branch[]; media: MediaMap; preview: boolean }) {
  const lang = useLang()
  const say = useSay()
  const base = useBase()
  const tags = tagsOf(e, lang)
  useHead({ title: e.title, description: e.body, noindex: preview })
  return (
    <article className="pg-article">
      <Back to="#services">{say('الخدمات', 'Services')}</Back>
      <header className="pg-head">
        <h1>{e.title}</h1>
        {e.body ? <p>{e.body}</p> : null}
      </header>
      <div className="pg-split">
        <div className="pg-body">
          <Cover media={media} ids={e.mediaIds} />
          <Text>{e.details}</Text>
          <Photos media={media} ids={e.mediaIds} />
        </div>
        <aside className="pg-facts" aria-label={say('بيانات الخدمة', 'Service details')}>
          {branches.length ? (
            <>
              <h2>{say('أين تُقدَّم', 'Where it is given')}</h2>
              <Links rows={branches.map((b) => ({ href: `${base}/branches/${encodeURIComponent(b.id)}`, title: b.name, note: b.city }))} />
            </>
          ) : null}
          {tags.length ? (
            <ul className="tags">
              {tags.map((t) => (
                <li key={t} className="tag">
                  {t}
                </li>
              ))}
            </ul>
          ) : null}
          <a className="pg-btn is-main" href={`${base}/contact`}>
            {say('اسأل عن هذه الخدمة', 'Ask about this service')}
          </a>
        </aside>
      </div>
      {others.length ? (
        <section className="pg-related">
          <h2>{say('خدمات أخرى', 'Other services')}</h2>
          <Links rows={others.map((x) => ({ href: `${base}/services/${encodeURIComponent(x.id)}${preview ? '?preview=1' : ''}`, title: x.title }))} />
        </section>
      ) : null}
    </article>
  )
}

export function LocationPage({ id }: { id: string }) {
  const lang = useLang()
  const { data, error, reload } = useQuery(async () => {
    const [all, home] = await Promise.all([api.public.branches(), homeConfig(false, lang).catch(() => null)])
    const branches = branchesIn(all, lang)
    const b = branches.find((x) => x.id === id)
    return { b, branches, services: home ? servicesOf(home).filter((e) => e.branchIds?.includes(id)) : [], media: await photos(b?.mediaIds, lang) }
  }, `branch/${id}/${lang}`)
  if (error) return <PageProblem error={error} retry={reload} />
  if (!data) return <Loading />
  const { b, ...rest } = data
  return b ? <Location b={b} {...rest} /> : <NotFound />
}

function Location({ b, branches, services, media }: { b: Branch; branches: Branch[]; services: HomeEntry[]; media: MediaMap }) {
  const lang = useLang()
  const say = useSay()
  const base = useBase()
  const site = useSite()
  const own = useMemo(() => [b], [b])
  const others = branches.filter((x) => x !== b)
  const link = siteHref(b.pageHref, true, lang)
  const outside = /^https:/i.test(link)
  const fresh = <span className="sr-only"> ({say('يفتح في نافذة جديدة', 'opens in a new window')})</span>
  useHead({ title: b.name, description: b.description || [b.name, b.city, b.address].filter(Boolean).join(say('، ', ', ')) })
  return (
    <article className="pg-article">
      <Back to="#branches">{say('مواقع خدماتنا', 'Our service locations')}</Back>
      <header className="pg-head">
        <h1>{b.name}</h1>
        <p className="pg-meta">
          <span>{b.city}</span>
          {b.isMain ? <span className="tag">{say('الموقع الرئيسي', 'Main location')}</span> : null}
        </p>
      </header>
      <div className="pg-split">
        <div className="pg-body">
          <Cover media={media} ids={b.mediaIds} />
          <Text>{b.description}</Text>
          {services.length ? (
            <section>
              <h2>{say('الخدمات في هذا الموقع', 'Services at this location')}</h2>
              <Links rows={services.map((e) => ({ href: `${base}/services/${encodeURIComponent(e.id)}`, title: e.title }))} />
            </section>
          ) : null}
          <Photos media={media} ids={b.mediaIds} />
        </div>
        <aside className="pg-facts" aria-label={say('بيانات الموقع', 'Location details')}>
          <div className="branches pg-spot">
            <BranchMap branches={own} selectedId={b.id} logo={site?.logo || undefined} small />
          </div>
          <dl>
            {b.address ? (
              <div>
                <dt>{say('العنوان', 'Address')}</dt>
                <dd>{b.address}</dd>
              </div>
            ) : null}
            {b.hours ? (
              <div>
                <dt>{say('ساعات العمل', 'Working hours')}</dt>
                <dd>{b.hours}</dd>
              </div>
            ) : null}
            {b.phones.length ? (
              <div>
                <dt>{say('الهاتف', 'Phone')}</dt>
                {b.phones.map((p) => (
                  <dd key={p}>
                    <a className="pg-tel" href={telHref(p)} dir="ltr">
                      {p}
                    </a>
                  </dd>
                ))}
              </div>
            ) : null}
          </dl>
          <a className="pg-btn is-main" href={directions(b)} target="_blank" rel="noopener noreferrer">
            {say('الاتجاهات على الخريطة', 'Directions on the map')}
            {fresh}
          </a>
          {link ? (
            <a className="pg-btn" href={link} {...(outside ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
              {say('معلومات أكثر', 'More information')}
              {outside ? fresh : null}
            </a>
          ) : null}
        </aside>
      </div>
      {others.length ? (
        <section className="pg-related">
          <h2>{say('مواقع أخرى', 'Other locations')}</h2>
          <Links rows={others.map((x) => ({ href: `${base}/branches/${encodeURIComponent(x.id)}`, title: x.name, note: x.city }))} />
        </section>
      ) : null}
    </article>
  )
}
