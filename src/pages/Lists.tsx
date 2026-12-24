import { useEffect, useState } from 'react'
import { MapPin, Pin, Search as SearchIcon } from 'lucide-react'
import { api } from '../cms/api'
import { Picture, type MediaMap } from '../cms/Blocks'
import { fmtDate, fmtNumber, plural } from '../cms/format'
import { setQuery, useDebounced, useQuery, useRoute } from '../cms/hooks'
import { inLang, mediaIn, only, termsIn } from '../cms/english'
import { DOC_KIND, DOC_KIND_EN, PROJECT_STATUS, PROJECT_STATUS_EN, TYPE, TYPE_EN } from '../cms/labels'
import { useBase, useLang, useSay } from '../cms/lang'
import type { ContentType, DocumentKind, ProjectStatus, PublicItem } from '../cms/types'
import { coverOf, covers, Loading, More, Nothing, PageHead, Problem } from './shared'

const STEP = 9

function useFilters() {
  const { query } = useRoute()
  return (k: string) => query.get(k) ?? ''
}

function SearchBox({ label }: { label: string }) {
  const f = useFilters()
  const [text, setText] = useState(f('q'))
  const slow = useDebounced(text)
  useEffect(() => {
    if (slow !== f('q')) setQuery({ q: slow })
    // Only typing should write to the address.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [slow])
  return (
    <label className="pg-field pg-search">
      <span>{label}</span>
      <span className="pg-search-box">
        <SearchIcon size={18} strokeWidth={1.75} aria-hidden="true" />
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
      </span>
    </label>
  )
}

function Pick({ name, label, all, options }: { name: string; label: string; all: string; options: [string, string][] }) {
  const f = useFilters()
  return (
    <label className="pg-field">
      <span>{label}</span>
      <select value={f(name)} onChange={(e) => setQuery({ [name]: e.target.value })}>
        <option value="">{all}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  )
}

function DateField({ name, label }: { name: string; label: string }) {
  const f = useFilters()
  return (
    <label className="pg-field">
      <span>{label}</span>
      <input type="date" value={f(name)} onChange={(e) => setQuery({ [name]: e.target.value })} />
    </label>
  )
}

function Empty({ filtered, title }: { filtered: boolean; title: string }) {
  const { path } = useRoute()
  const say = useSay()
  return filtered ? (
    <Nothing title={say('لا توجد نتائج بهذه الشروط', 'Nothing matches these filters')}>
      <a className="pg-btn" href={`#${path}`}>
        {say('امسح الشروط', 'Clear filters')}
      </a>
    </Nothing>
  ) : (
    <Nothing title={title} />
  )
}

export function NewsRow({ x, media, category, big }: { x: PublicItem; media: MediaMap; category?: string; big?: boolean }) {
  const base = useBase()
  const lang = useLang()
  const say = useSay()
  return (
    <article className={`pg-news${big ? ' is-big' : ''}`}>
      {media[coverOf(x)] ? <Picture media={media[coverOf(x)]} className="pg-news-img" eager={big} size={big ? 1200 : 480} /> : null}
      <div>
        <p className="pg-meta">
          {x.pinned ? <Pin size={14} aria-label={say('مثبّت', 'Pinned')} /> : null}
          <time dateTime={x.publishedAt}>{fmtDate(x.publishedAt, lang)}</time>
          {category ? <span className="tag">{category}</span> : null}
        </p>
        <h2>
          {/* The whole address: this row is also shown on the homepage. */}
          <a href={`/pages/${base}/${x.type}/${encodeURIComponent(x.fields.slug)}`}>{x.fields.title}</a>
        </h2>
        <p className="pg-sum">{x.fields.summary}</p>
      </div>
    </article>
  )
}

export function NewsList({ type }: { type: 'news' | 'posts' }) {
  const lang = useLang()
  const say = useSay()
  const f = useFilters()
  const [limit, setLimit] = useState(STEP)
  const filters = { search: f('q'), categoryId: f('category'), from: f('from'), to: f('to') }
  const filtered = Object.values(filters).some(Boolean)
  const { data, error, reload } = useQuery(
    async () => {
      const [page, terms] = await Promise.all([api.public.list(type, { ...filters, limit, ...only(lang) }), api.public.terms()])
      return { totalCount: page.totalCount, results: inLang(page.results, lang), terms: termsIn(terms, lang), media: mediaIn(await covers(page.results), lang) }
    },
    JSON.stringify([type, filters, limit]),
  )
  const cats = data?.terms.filter((t) => t.kind === 'category' && (!t.scope || t.scope === type)) ?? []
  const lead = type === 'news' ? say('أخبار الحفر والصيانة والزيارات الميدانية.', 'News of drilling, repairs and field visits.') : say('إعلانات الإدارات والمكاتب.', 'Announcements from departments and offices.')
  return (
    <>
      <PageHead title={say(TYPE[type].many, TYPE_EN[type])} lead={lead} />
      <div className="pg-filters">
        <SearchBox label={say('ابحث', 'Search')} />
        <Pick name="category" label={say('التصنيف', 'Category')} all={say('كل التصنيفات', 'All categories')} options={cats.map((c) => [c.id, c.name])} />
        <DateField name="from" label={say('من تاريخ', 'From')} />
        <DateField name="to" label={say('إلى تاريخ', 'To')} />
      </div>
      {error ? (
        <Problem error={error} retry={reload} />
      ) : !data ? (
        <Loading />
      ) : data.results.length ? (
        <>
          <p className="sr-only" role="status">
            {say(plural(data.totalCount, 'نتيجة واحدة', 'نتيجتان', 'نتائج', 'نتيجة'), `${data.totalCount} ${data.totalCount === 1 ? 'result' : 'results'}`)}
          </p>
          <div className="pg-rows">
            {data.results.map((x, i) => (
              <NewsRow
                key={x.id}
                x={x}
                media={data.media}
                big={i === 0 && !filtered}
                category={data.terms.find((t) => t.id === x.fields.categoryId)?.name}
              />
            ))}
          </div>
          <More shown={data.results.length} total={data.totalCount} onMore={() => setLimit(limit + STEP)} />
        </>
      ) : (
        <Empty filtered={filtered} title={say(`لم تُنشر ${TYPE[type].many} بعد`, `No ${TYPE_EN[type].toLowerCase()} published yet`)} />
      )}
    </>
  )
}

export function Progress({ value }: { value: number | null }) {
  const lang = useLang()
  const label = useSay()('نسبة الإنجاز', 'Progress')
  if (value === null) return null
  return (
    <div className="pg-progress">
      <span>{label}</span>
      <strong>{fmtNumber(value, lang)}%</strong>
      <progress max={100} value={value} aria-label={label} />
    </div>
  )
}

export function StatusTag({ status }: { status: ProjectStatus }) {
  const names = useLang() === 'en' ? PROJECT_STATUS_EN : PROJECT_STATUS
  return <span className={`pg-status is-${status}`}>{names[status]}</span>
}

function ProjectCard({ x, media }: { x: PublicItem; media: MediaMap }) {
  const p = x.fields.project!
  const base = useBase()
  return (
    <article className="pg-card">
      <Picture media={media[x.fields.coverId]} />
      <div className="pg-card-body">
        <p className="pg-meta">
          <StatusTag status={p.status} />
          {p.kind ? <span className="tag">{p.kind}</span> : null}
        </p>
        <h2>
          <a href={`${base}/projects/${encodeURIComponent(x.fields.slug)}`}>{x.fields.title}</a>
        </h2>
        {p.city ? (
          <p className="pg-place">
            <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
            {p.location.name || p.city}
          </p>
        ) : null}
        <p className="pg-sum">{x.fields.summary}</p>
        <Progress value={p.progress} />
      </div>
    </article>
  )
}

export function ProjectsList() {
  const lang = useLang()
  const say = useSay()
  const f = useFilters()
  const [limit, setLimit] = useState(STEP)
  const filters = { search: f('q'), regionId: f('region'), projectStatus: f('status') }
  const filtered = Object.values(filters).some(Boolean)
  const { data, error, reload } = useQuery(
    async () => {
      const [page, terms] = await Promise.all([api.public.list('projects', { ...filters, limit, ...only(lang) }), api.public.terms()])
      return { totalCount: page.totalCount, results: inLang(page.results, lang), terms: termsIn(terms, lang), media: mediaIn(await covers(page.results), lang) }
    },
    JSON.stringify([filters, limit]),
  )
  return (
    <>
      <PageHead title={say('المشاريع', TYPE_EN.projects)} lead={say('مشاريع حفر الآبار وصيانتها وتجهيزها، مع مواقعها ومراحلها.', 'Well drilling, repair and equipment projects, with their sites and stages.')} />
      <div className="pg-filters">
        <SearchBox label={say('ابحث باسم المشروع أو المدينة', 'Search by project or town')} />
        <Pick
          name="region"
          label={say('المنطقة', 'Region')}
          all={say('كل المناطق', 'All regions')}
          options={data?.terms.filter((t) => t.kind === 'region').map((t) => [t.id, t.name]) ?? []}
        />
        <Pick name="status" label={say('الحالة', 'Status')} all={say('كل الحالات', 'All statuses')} options={Object.entries(lang === 'en' ? PROJECT_STATUS_EN : PROJECT_STATUS)} />
      </div>
      {error ? (
        <Problem error={error} retry={reload} />
      ) : !data ? (
        <Loading />
      ) : data.results.length ? (
        <>
          <div className="pg-cards">
            {data.results.map((x) => (
              <ProjectCard key={x.id} x={x} media={data.media} />
            ))}
          </div>
          <More shown={data.results.length} total={data.totalCount} onMore={() => setLimit(limit + STEP)} />
        </>
      ) : (
        <Empty filtered={filtered} title={say('لم تُنشر مشاريع بعد', 'No projects published yet')} />
      )}
    </>
  )
}

export function DocumentsList() {
  const lang = useLang()
  const say = useSay()
  const base = useBase()
  const kinds = lang === 'en' ? DOC_KIND_EN : DOC_KIND
  const f = useFilters()
  const [limit, setLimit] = useState(20)
  const filters = { search: f('q'), kind: f('kind') }
  const filtered = Object.values(filters).some(Boolean)
  const { data, error, reload } = useQuery(
    async () => {
      const page = await api.public.list('documents', { ...filters, limit, ...only(lang) })
      return { totalCount: page.totalCount, results: inLang(page.results, lang) }
    },
    JSON.stringify([filters, limit]),
  )
  return (
    <>
      <PageHead title={say('القرارات والوثائق', TYPE_EN.documents)} lead={say('القرارات والتعاميم والعطاءات والتقارير والنماذج.', 'Decisions, circulars, tenders, reports and forms.')} />
      <div className="pg-filters">
        <SearchBox label={say('ابحث بالعنوان أو الرقم', 'Search by title or number')} />
        <Pick name="kind" label={say('النوع', 'Type')} all={say('كل الأنواع', 'All types')} options={Object.entries(kinds)} />
      </div>
      {error ? (
        <Problem error={error} retry={reload} />
      ) : !data ? (
        <Loading />
      ) : data.results.length ? (
        <>
          <ul className="pg-docs">
            {data.results.map((x) => (
              <li key={x.id}>
                <span className="tag">{kinds[x.fields.document!.kind as DocumentKind]}</span>
                <a href={`${base}/documents/${encodeURIComponent(x.fields.slug)}`}>{x.fields.title}</a>
                <bdi>{x.fields.document!.number}</bdi>
                <time dateTime={x.fields.document!.issuedAt}>{fmtDate(x.fields.document!.issuedAt, lang)}</time>
              </li>
            ))}
          </ul>
          <More shown={data.results.length} total={data.totalCount} onMore={() => setLimit(limit + 20)} />
        </>
      ) : (
        <Empty filtered={filtered} title={say('لم تُنشر وثائق بعد', 'No documents published yet')} />
      )}
    </>
  )
}

export function Search() {
  const lang = useLang()
  const say = useSay()
  const base = useBase()
  const f = useFilters()
  const q = f('q')
  const { data, error, reload } = useQuery(async () => inLang((await api.public.search(q, lang)).results, lang), q)
  const groups = (['pages', 'news', 'posts', 'projects', 'documents'] as ContentType[])
    .map((t) => ({ t, rows: data?.filter((x) => x.type === t) ?? [] }))
    .filter((g) => g.rows.length)
  return (
    <>
      <PageHead title={say('البحث', 'Search')} />
      <div className="pg-filters">
        <SearchBox label={say('اكتب كلمة أو أكثر، مثل: الزاوية', 'Type one or more words, such as Zawiya')} />
      </div>
      {error ? (
        <Problem error={error} retry={reload} />
      ) : q.trim().length < 2 ? null : !data ? (
        <Loading />
      ) : groups.length ? (
        groups.map((g) => (
          <section key={g.t} className="pg-results">
            <h2>{say(TYPE[g.t].many, TYPE_EN[g.t])}</h2>
            <ul>
              {g.rows.map((x) => (
                <li key={x.id}>
                  <a href={`${base}/${x.type}/${encodeURIComponent(x.fields.slug)}`}>{x.fields.title}</a>
                  <p>{x.fields.summary}</p>
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <Nothing title={say(`لا توجد نتائج عن «${q}»`, `No results for “${q}”`)}>
          <p>{say('جرّب كلمة أقصر أو اسم المدينة.', 'Try a shorter word or the name of a town.')}</p>
        </Nothing>
      )}
    </>
  )
}
