import { useEffect, useState } from 'react'
import { MapPin, Pin, Search as SearchIcon } from 'lucide-react'
import { api } from '../cms/api'
import { Picture, type MediaMap } from '../cms/Blocks'
import { fmtDate, fmtNumber, plural } from '../cms/format'
import { setQuery, useDebounced, useQuery, useRoute } from '../cms/hooks'
import { DOC_KIND, PROJECT_STATUS, TYPE } from '../cms/labels'
import type { ContentType, DocumentKind, ProjectStatus, PublicItem } from '../cms/types'
import { covers, Loading, More, Nothing, PageHead, Problem } from './shared'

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
  return filtered ? (
    <Nothing title="لا توجد نتائج بهذه الشروط">
      <a className="pg-btn" href={`#${path}`}>
        امسح الشروط
      </a>
    </Nothing>
  ) : (
    <Nothing title={title} />
  )
}

export function NewsRow({ x, media, category, big }: { x: PublicItem; media: MediaMap; category?: string; big?: boolean }) {
  return (
    <article className={`pg-news${big ? ' is-big' : ''}`}>
      {x.fields.coverId ? <Picture media={media[x.fields.coverId]} className="pg-news-img" eager={big} size={big ? 1200 : 480} /> : null}
      <div>
        <p className="pg-meta">
          {x.pinned ? <Pin size={14} aria-label="مثبّت" /> : null}
          <time dateTime={x.publishedAt}>{fmtDate(x.publishedAt)}</time>
          {category ? <span className="tag">{category}</span> : null}
        </p>
        <h2>
          {/* The whole address: this row is also shown on the homepage. */}
          <a href={`/pages/#/${x.type}/${encodeURIComponent(x.fields.slug)}`}>{x.fields.title}</a>
        </h2>
        <p className="pg-sum">{x.fields.summary}</p>
      </div>
    </article>
  )
}

export function NewsList({ type }: { type: 'news' | 'posts' }) {
  const f = useFilters()
  const [limit, setLimit] = useState(STEP)
  const filters = { search: f('q'), categoryId: f('category'), from: f('from'), to: f('to') }
  const filtered = Object.values(filters).some(Boolean)
  const { data, error, reload } = useQuery(
    async () => {
      const [page, terms] = await Promise.all([api.public.list(type, { ...filters, limit }), api.public.terms()])
      return { ...page, terms, media: await covers(page.results) }
    },
    JSON.stringify([type, filters, limit]),
  )
  const cats = data?.terms.filter((t) => t.kind === 'category' && (!t.scope || t.scope === type)) ?? []
  const lead = type === 'news' ? 'أخبار الحفر والصيانة والزيارات الميدانية.' : 'إعلانات الإدارات والمكاتب.'
  return (
    <>
      <PageHead title={TYPE[type].many} lead={lead} />
      <div className="pg-filters">
        <SearchBox label="ابحث" />
        <Pick name="category" label="التصنيف" all="كل التصنيفات" options={cats.map((c) => [c.id, c.name])} />
        <DateField name="from" label="من تاريخ" />
        <DateField name="to" label="إلى تاريخ" />
      </div>
      {error ? (
        <Problem error={error} retry={reload} />
      ) : !data ? (
        <Loading />
      ) : data.results.length ? (
        <>
          <p className="sr-only" role="status">
            {plural(data.totalCount, 'نتيجة واحدة', 'نتيجتان', 'نتائج', 'نتيجة')}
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
        <Empty filtered={filtered} title={`لم تُنشر ${TYPE[type].many} بعد`} />
      )}
    </>
  )
}

export function Progress({ value }: { value: number | null }) {
  if (value === null) return null
  return (
    <div className="pg-progress">
      <span>نسبة الإنجاز</span>
      <strong>{fmtNumber(value)}%</strong>
      <progress max={100} value={value} aria-label="نسبة الإنجاز" />
    </div>
  )
}

export function StatusTag({ status }: { status: ProjectStatus }) {
  return <span className={`pg-status is-${status}`}>{PROJECT_STATUS[status]}</span>
}

function ProjectCard({ x, media }: { x: PublicItem; media: MediaMap }) {
  const p = x.fields.project!
  return (
    <article className="pg-card">
      <Picture media={media[x.fields.coverId]} />
      <div className="pg-card-body">
        <p className="pg-meta">
          <StatusTag status={p.status} />
          {p.kind ? <span className="tag">{p.kind}</span> : null}
        </p>
        <h2>
          <a href={`#/projects/${encodeURIComponent(x.fields.slug)}`}>{x.fields.title}</a>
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
  const f = useFilters()
  const [limit, setLimit] = useState(STEP)
  const filters = { search: f('q'), regionId: f('region'), projectStatus: f('status') }
  const filtered = Object.values(filters).some(Boolean)
  const { data, error, reload } = useQuery(
    async () => {
      const [page, terms] = await Promise.all([api.public.list('projects', { ...filters, limit }), api.public.terms()])
      return { ...page, terms, media: await covers(page.results) }
    },
    JSON.stringify([filters, limit]),
  )
  return (
    <>
      <PageHead title="المشاريع" lead="مشاريع حفر الآبار وصيانتها وتجهيزها، مع مواقعها ومراحلها." />
      <div className="pg-filters">
        <SearchBox label="ابحث باسم المشروع أو المدينة" />
        <Pick
          name="region"
          label="المنطقة"
          all="كل المناطق"
          options={data?.terms.filter((t) => t.kind === 'region').map((t) => [t.id, t.name]) ?? []}
        />
        <Pick name="status" label="الحالة" all="كل الحالات" options={Object.entries(PROJECT_STATUS)} />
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
        <Empty filtered={filtered} title="لم تُنشر مشاريع بعد" />
      )}
    </>
  )
}

export function DocumentsList() {
  const f = useFilters()
  const [limit, setLimit] = useState(20)
  const filters = { search: f('q'), kind: f('kind') }
  const filtered = Object.values(filters).some(Boolean)
  const { data, error, reload } = useQuery(
    () => api.public.list('documents', { ...filters, limit }),
    JSON.stringify([filters, limit]),
  )
  return (
    <>
      <PageHead title="القرارات والوثائق" lead="القرارات والتعاميم والعطاءات والتقارير والنماذج." />
      <div className="pg-filters">
        <SearchBox label="ابحث بالعنوان أو الرقم" />
        <Pick name="kind" label="النوع" all="كل الأنواع" options={Object.entries(DOC_KIND)} />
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
                <span className="tag">{DOC_KIND[x.fields.document!.kind as DocumentKind]}</span>
                <a href={`#/documents/${encodeURIComponent(x.fields.slug)}`}>{x.fields.title}</a>
                <bdi>{x.fields.document!.number}</bdi>
                <time dateTime={x.fields.document!.issuedAt}>{fmtDate(x.fields.document!.issuedAt)}</time>
              </li>
            ))}
          </ul>
          <More shown={data.results.length} total={data.totalCount} onMore={() => setLimit(limit + 20)} />
        </>
      ) : (
        <Empty filtered={filtered} title="لم تُنشر وثائق بعد" />
      )}
    </>
  )
}

export function Search() {
  const f = useFilters()
  const q = f('q')
  const { data, error, reload } = useQuery(() => api.public.search(q), q)
  const groups = (['pages', 'news', 'posts', 'projects', 'documents'] as ContentType[])
    .map((t) => ({ t, rows: data?.results.filter((x) => x.type === t) ?? [] }))
    .filter((g) => g.rows.length)
  return (
    <>
      <PageHead title="البحث" />
      <div className="pg-filters">
        <SearchBox label="اكتب كلمة أو أكثر، مثل: الزاوية" />
      </div>
      {error ? (
        <Problem error={error} retry={reload} />
      ) : q.trim().length < 2 ? null : !data ? (
        <Loading />
      ) : groups.length ? (
        groups.map((g) => (
          <section key={g.t} className="pg-results">
            <h2>{TYPE[g.t].many}</h2>
            <ul>
              {g.rows.map((x) => (
                <li key={x.id}>
                  <a href={`#/${x.type}/${encodeURIComponent(x.fields.slug)}`}>{x.fields.title}</a>
                  <p>{x.fields.summary}</p>
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <Nothing title={`لا توجد نتائج عن «${q}»`}>
          <p>جرّب كلمة أقصر أو اسم المدينة.</p>
        </Nothing>
      )}
    </>
  )
}
