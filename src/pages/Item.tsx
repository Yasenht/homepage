import { useEffect, useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { api } from '../cms/api'
import { blockMedia, Blocks, FileLink, Picture, Places, type MediaMap } from '../cms/Blocks'
import { fmtDate, fmtNumber } from '../cms/format'
import { replaceRoute, useQuery } from '../cms/hooks'
import { DOC_KIND, TYPE } from '../cms/labels'
import { useHead } from '../cms/site'
import type { ContentType, ProjectFields, PublicItem, Term } from '../cms/types'
import { NewsRow, Progress, StatusTag } from './Lists'
import { covers, Loading, NotFound, PageProblem, toMap } from './shared'

function Fact({ label, children }: { label: string; children?: React.ReactNode }) {
  return children ? (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  ) : null
}

function Compare({ before, after, caption, media }: { before: string; after: string; caption: string; media: MediaMap }) {
  const [at, setAt] = useState(50)
  if (!media[before] || !media[after]) return null
  return (
    <figure className="pg-compare">
      <div>
        <Picture media={media[after]} size={1200} />
        <div style={{ clipPath: `inset(0 0 0 ${100 - at}%)` }}>
          <Picture media={media[before]} size={1200} />
        </div>
        <span>قبل</span>
        <span>بعد</span>
      </div>
      <label>
        <span className="sr-only">حرّك للمقارنة بين الصورتين</span>
        <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} />
      </label>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  )
}

function ProjectInfo({ p, media, terms }: { p: ProjectFields; media: MediaMap; terms: Term[] }) {
  return (
    <aside className="pg-facts" aria-label="بيانات المشروع">
      <Progress value={p.progress} />
      <dl>
        <Fact label="المدينة">{p.city}</Fact>
        <Fact label="المنطقة">{terms.find((t) => t.id === p.regionId)?.name}</Fact>
        <Fact label="الجهة المشرفة">{p.supervisor}</Fact>
        <Fact label="الجهة المنفذة">{p.implementer}</Fact>
        <Fact label="تاريخ البدء">{p.startDate && fmtDate(p.startDate)}</Fact>
        <Fact label="الإنجاز المتوقع">{p.expectedEnd && fmtDate(p.expectedEnd)}</Fact>
        <Fact label="الإنجاز الفعلي">{p.actualEnd && fmtDate(p.actualEnd)}</Fact>
        <Fact label="التكلفة">{p.costPublic && p.cost !== null ? `${fmtNumber(p.cost)} د.ل` : null}</Fact>
      </dl>
      {p.reportIds.map((i) => (
        <FileLink key={i} media={media[i]} label="" />
      ))}
    </aside>
  )
}

function ProjectMore({ p, media }: { p: ProjectFields; media: MediaMap }) {
  return (
    <>
      {p.objectives ? (
        <section>
          <h2>أهداف المشروع</h2>
          <p className="pg-pre">{p.objectives}</p>
        </section>
      ) : null}
      {p.stages.length ? (
        <section>
          <h2>مراحل التنفيذ</h2>
          <ol className="pg-stages">
            {p.stages.map((s) => (
              <li key={s.id} className={s.done ? 'is-done' : ''}>
                <span className="pg-stage-mark">{s.done ? <Check size={14} aria-hidden="true" /> : null}</span>
                <span>{s.title}</span>
                <small>
                  {s.done ? 'اكتملت' : 'لم تكتمل'}
                  {s.date ? `، ${fmtDate(s.date)}` : ''}
                </small>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      {p.beforeAfter.length ? (
        <section>
          <h2>قبل العمل وبعده</h2>
          {p.beforeAfter.map((x) => (
            <Compare key={x.id} before={x.beforeId} after={x.afterId} caption={x.caption} media={media} />
          ))}
        </section>
      ) : null}
      {p.sites.length ? (
        <section>
          <h2>المواقع</h2>
          <ul className="pg-docs">
            {p.sites.map((s, i) => (
              <li key={i}>
                <span>{s.name}</span>
                {s.code ? <bdi dir="rtl">{s.code}</bdi> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {p.location.lat !== null ? (
        <section>
          <h2>الموقع على الخريطة</h2>
          <Places places={[p.location]} />
        </section>
      ) : null}
      {p.updates.length ? (
        <section>
          <h2>آخر التحديثات</h2>
          <ul className="pg-updates">
            {[...p.updates]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((u) => (
                <li key={u.id}>
                  <time dateTime={u.date}>{fmtDate(u.date)}</time>
                  <p>{u.text}</p>
                </li>
              ))}
          </ul>
        </section>
      ) : null}
    </>
  )
}

async function load(type: ContentType, slug: string, preview: boolean) {
  const [item, terms] = await Promise.all([api.public.get(type, slug, preview), api.public.terms()])
  const f = item.fields
  const p = f.project
  const [mediaList, near] = await Promise.all([
    api.public.media([
      ...new Set(
        [
          f.coverId,
          ...blockMedia(f.blocks),
          f.document?.fileId ?? '',
          ...(p?.reportIds ?? []),
          ...(p?.beforeAfter.flatMap((x) => [x.beforeId, x.afterId]) ?? []),
        ].filter(Boolean),
      ),
    ]),
    type === 'news' || type === 'posts'
      ? api.public.list(type, { exclude: item.id, categoryId: f.categoryId, limit: 3 })
      : Promise.resolve({ results: [] as PublicItem[] }),
  ])
  return { item, terms, related: near.results, media: { ...toMap(mediaList), ...(await covers(near.results)) } }
}

export function ItemPage({ type, slug, preview }: { type: ContentType; slug: string; preview: boolean }) {
  const { data, error, reload } = useQuery(() => load(type, slug, preview), `${type}/${slug}/${preview}`)
  // The server still finds an item by an address it had before; the address bar then gets the current one.
  const current = data?.item.fields.slug
  const moved = !preview && !!current && current !== slug
  useEffect(() => {
    if (moved) replaceRoute(`/${type}/${encodeURIComponent(current)}`)
  }, [moved, type, current])

  if (error) return error.status === 404 && !preview ? <NotFound /> : <PageProblem error={error} retry={reload} />
  if (!data || moved) return <Loading />
  return <Article type={type} preview={preview} {...data} />
}

function Article({ type, preview, item, terms, media, related }: Awaited<ReturnType<typeof load>> & { type: ContentType; preview: boolean }) {
  const f = item.fields
  useHead({ title: f.seoTitle || f.title, description: f.seoDescription || f.summary, noindex: f.noindex || preview })
  const d = f.document
  const category = terms.find((t) => t.id === f.categoryId)?.name
  const tags = f.tags.map((id) => terms.find((t) => t.id === id)?.name).filter(Boolean)
  return (
    <article className="pg-article">
      {type !== 'pages' ? (
        <a className="pg-back" href={`#/${type}`}>
          <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
          {TYPE[type].many}
        </a>
      ) : null}
      <header className="pg-head">
        <h1>{f.title || 'بدون عنوان'}</h1>
        {f.subtitle ? <p className="pg-subtitle">{f.subtitle}</p> : null}
        {type !== 'pages' ? (
          <p className="pg-meta">
            {f.project ? <StatusTag status={f.project.status} /> : null}
            {item.publishedAt ? <time dateTime={item.publishedAt}>{fmtDate(item.publishedAt)}</time> : null}
            {category ? <span className="tag">{category}</span> : null}
            {f.author ? <span>{f.author}</span> : null}
          </p>
        ) : null}
      </header>
      <div className={f.project || d ? 'pg-split' : ''}>
        <div className="pg-body">
          {f.coverId && media[f.coverId] ? (
            <figure className="pg-cover">
              <Picture media={media[f.coverId]} eager size={1200} />
              {media[f.coverId].credit ? <figcaption>الصورة: {media[f.coverId].credit}</figcaption> : null}
            </figure>
          ) : null}
          {f.blocks.length ? <Blocks blocks={f.blocks} media={media} /> : f.summary ? <p>{f.summary}</p> : null}
          {f.project ? <ProjectMore p={f.project} media={media} /> : null}
          {f.news?.source ? (
            <p className="pg-source">
              المصدر:{' '}
              {f.news.sourceUrl ? (
                <a href={f.news.sourceUrl} target="_blank" rel="noopener noreferrer">
                  {f.news.source}
                  <span className="sr-only"> (يفتح في نافذة جديدة)</span>
                </a>
              ) : (
                f.news.source
              )}
            </p>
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
        </div>
        {f.project ? <ProjectInfo p={f.project} media={media} terms={terms} /> : null}
        {d ? (
          <aside className="pg-facts" aria-label="بيانات الوثيقة">
            <dl>
              <Fact label="النوع">{DOC_KIND[d.kind]}</Fact>
              <Fact label="الرقم">{d.number && <bdi>{d.number}</bdi>}</Fact>
              <Fact label="تاريخ الإصدار">{d.issuedAt && fmtDate(d.issuedAt)}</Fact>
              <Fact label="آخر موعد للتقديم">{d.deadline && fmtDate(d.deadline)}</Fact>
              <Fact label="جهة الإصدار">{f.organization}</Fact>
            </dl>
            <FileLink media={media[d.fileId]} label="" />
          </aside>
        ) : null}
      </div>
      {related.length ? (
        <section className="pg-related">
          <h2>اقرأ أيضًا</h2>
          <div className="pg-rows">
            {related.map((x) => (
              <NewsRow key={x.id} x={x} media={media} />
            ))}
          </div>
        </section>
      ) : null}
    </article>
  )
}
