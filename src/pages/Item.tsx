import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { api } from '../cms/api'
import { blockMedia, Blocks, FileLink, Picture, Places, type MediaMap } from '../cms/Blocks'
import { inLang, mediaIn, only, termsIn, toEnglish } from '../cms/english'
import { fmtDate, fmtNumber } from '../cms/format'
import { replaceRoute, useQuery } from '../cms/hooks'
import { DOC_KIND, DOC_KIND_EN, TYPE, TYPE_EN } from '../cms/labels'
import { useBase, useLang, useSay } from '../cms/lang'
import { allNews } from '../cms/news'
import { useHead } from '../cms/site'
import type { ContentType, Lang, ProjectFields, PublicItem, Term } from '../cms/types'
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
  const say = useSay()
  if (!media[before] || !media[after]) return null
  return (
    <figure className="pg-compare">
      <div>
        <Picture media={media[after]} size={1200} />
        <div style={{ clipPath: `inset(0 0 0 ${100 - at}%)` }}>
          <Picture media={media[before]} size={1200} />
        </div>
        <span>{say('قبل', 'Before')}</span>
        <span>{say('بعد', 'After')}</span>
      </div>
      <label>
        <span className="sr-only">{say('حرّك للمقارنة بين الصورتين', 'Move to compare the two photos')}</span>
        <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} />
      </label>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  )
}

function ProjectInfo({ p, media, terms }: { p: ProjectFields; media: MediaMap; terms: Term[] }) {
  const lang = useLang()
  const say = useSay()
  return (
    <aside className="pg-facts" aria-label={say('بيانات المشروع', 'Project details')}>
      <Progress value={p.progress} />
      <dl>
        <Fact label={say('المدينة', 'Place')}>{p.city}</Fact>
        <Fact label={say('المنطقة', 'Region')}>{terms.find((t) => t.id === p.regionId)?.name}</Fact>
        <Fact label={say('الجهة المشرفة', 'Supervised by')}>{p.supervisor}</Fact>
        <Fact label={say('الجهة المنفذة', 'Carried out by')}>{p.implementer}</Fact>
        <Fact label={say('تاريخ البدء', 'Started')}>{p.startDate && fmtDate(p.startDate, lang)}</Fact>
        <Fact label={say('الإنجاز المتوقع', 'Expected completion')}>{p.expectedEnd && fmtDate(p.expectedEnd, lang)}</Fact>
        <Fact label={say('الإنجاز الفعلي', 'Completed')}>{p.actualEnd && fmtDate(p.actualEnd, lang)}</Fact>
        <Fact label={say('التكلفة', 'Cost')}>{p.costPublic && p.cost !== null ? `${fmtNumber(p.cost, lang)} ${say('د.ل', 'LYD')}` : null}</Fact>
      </dl>
      {p.reportIds.map((i, k) => (
        <FileLink key={i} media={media[i]} label={say('', `Report ${k + 1}`)} />
      ))}
    </aside>
  )
}

function ProjectMore({ p, media }: { p: ProjectFields; media: MediaMap }) {
  const lang = useLang()
  const say = useSay()
  return (
    <>
      {p.objectives ? (
        <section>
          <h2>{say('أهداف المشروع', 'Project goals')}</h2>
          <p className="pg-pre">{p.objectives}</p>
        </section>
      ) : null}
      {p.stages.length ? (
        <section>
          <h2>{say('مراحل التنفيذ', 'Stages')}</h2>
          <ol className="pg-stages">
            {p.stages.map((s) => (
              <li key={s.id} className={s.done ? 'is-done' : ''}>
                <span className="pg-stage-mark">{s.done ? <Check size={14} aria-hidden="true" /> : null}</span>
                <span>{s.title}</span>
                <small>
                  {s.done ? say('اكتملت', 'Completed') : say('لم تكتمل', 'Not completed')}
                  {s.date ? `${say('،', ',')} ${fmtDate(s.date, lang)}` : ''}
                </small>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      {p.beforeAfter.length ? (
        <section>
          <h2>{say('قبل العمل وبعده', 'Before and after')}</h2>
          {p.beforeAfter.map((x) => (
            <Compare key={x.id} before={x.beforeId} after={x.afterId} caption={x.caption} media={media} />
          ))}
        </section>
      ) : null}
      {p.sites.length ? (
        <section>
          <h2>{say('المواقع', 'Sites')}</h2>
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
          <h2>{say('الموقع على الخريطة', 'Location on the map')}</h2>
          <Places places={[p.location]} />
        </section>
      ) : null}
      {p.updates.length ? (
        <section>
          <h2>{say('آخر التحديثات', 'Latest updates')}</h2>
          <ul className="pg-updates">
            {[...p.updates]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((u) => (
                <li key={u.id}>
                  <time dateTime={u.date}>{fmtDate(u.date, lang)}</time>
                  <p>{u.text}</p>
                </li>
              ))}
          </ul>
        </section>
      ) : null}
    </>
  )
}

async function load(type: ContentType, slug: string, preview: boolean, lang: Lang) {
  const [found, terms] = await Promise.all([api.public.get(type, slug, preview), api.public.terms()])
  const english = lang === 'en' ? toEnglish(found) : null
  const item = english ?? found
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
      ? allNews({ exclude: item.id, categoryId: f.categoryId, ...only(lang) }, 3)
      : Promise.resolve({ results: [] as PublicItem[] }),
  ])
  const related = inLang(near.results, lang)
  const media = { ...toMap(mediaList), ...(await covers(related)) }
  return { item, terms: termsIn(terms, lang), related, media: mediaIn(media, lang), untranslated: lang === 'en' && !english }
}

/** Published before its English copy was written. */
function ArabicOnly({ href }: { href: string }) {
  useHead({ title: 'Available in Arabic only', noindex: true })
  return (
    <div className="pg-note">
      <h1>This page is available in Arabic only</h1>
      <p>Its English version has not been published yet.</p>
      <a className="pg-btn" href={href} hrefLang="ar">
        Read it in Arabic
      </a>
    </div>
  )
}

export function ItemPage({ type, slug, preview }: { type: ContentType; slug: string; preview: boolean }) {
  const lang = useLang()
  const { data, error, reload } = useQuery(() => load(type, slug, preview, lang), `${type}/${slug}/${preview}/${lang}`)
  // The server still finds an item by an address it had before; the address bar then gets the current one.
  const current = data?.item.fields.slug
  const moved = !preview && !!current && current !== slug
  const base = useBase()
  useEffect(() => {
    if (moved) replaceRoute(`${base.slice(1)}/${type}/${encodeURIComponent(current)}`)
  }, [moved, base, type, current])

  if (error) return error.status === 404 && !preview ? <NotFound /> : <PageProblem error={error} retry={reload} />
  if (!data || moved) return <Loading />
  if (data.untranslated) return <ArabicOnly href={`#/${type}/${encodeURIComponent(slug)}${preview ? '?preview=1' : ''}`} />
  return <Article type={type} preview={preview} {...data} />
}

function Article({ type, preview, item, terms, media, related }: Awaited<ReturnType<typeof load>> & { type: ContentType; preview: boolean }) {
  const f = item.fields
  const lang = useLang()
  const say = useSay()
  const english = lang === 'en'
  const base = useBase()
  const Back = english ? ArrowLeft : ArrowRight
  useHead({ title: f.seoTitle || f.title, description: f.seoDescription || f.summary, noindex: f.noindex || preview })
  const d = f.document
  // Posts are listed with the news.
  const list = type === 'posts' ? 'news' : type
  const category = terms.find((t) => t.id === f.categoryId)?.name
  const tags = f.tags.map((id) => terms.find((t) => t.id === id)?.name).filter(Boolean)
  return (
    <article className="pg-article">
      {type !== 'pages' ? (
        <a className="pg-back" href={`${base}/${list}`}>
          <Back size={18} strokeWidth={1.75} aria-hidden="true" />
          {say(TYPE[list].many, TYPE_EN[list])}
        </a>
      ) : null}
      <header className="pg-head">
        <h1>{f.title || say('بدون عنوان', 'Untitled')}</h1>
        {f.subtitle ? <p className="pg-subtitle">{f.subtitle}</p> : null}
        {type !== 'pages' ? (
          <p className="pg-meta">
            {f.project ? <StatusTag status={f.project.status} /> : null}
            {item.publishedAt ? <time dateTime={item.publishedAt}>{fmtDate(item.publishedAt, lang)}</time> : null}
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
              {media[f.coverId].credit ? <figcaption>{say('الصورة:', 'Photo:')} {media[f.coverId].credit}</figcaption> : null}
            </figure>
          ) : null}
          {/* English copies always carry the Arabic galleries, which say nothing by themselves. */}
          {english && f.summary && f.blocks.every((b) => b.type === 'gallery') ? <p>{f.summary}</p> : null}
          {f.blocks.length ? <Blocks blocks={f.blocks} media={media} /> : f.summary && !english ? <p>{f.summary}</p> : null}
          {f.project ? <ProjectMore p={f.project} media={media} /> : null}
          {f.news?.source ? (
            <p className="pg-source">
              {say('المصدر:', 'Source:')}{' '}
              {f.news.sourceUrl ? (
                <a href={f.news.sourceUrl} target="_blank" rel="noopener noreferrer">
                  {f.news.source}
                  <span className="sr-only"> ({say('يفتح في نافذة جديدة', 'opens in a new tab')})</span>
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
          <aside className="pg-facts" aria-label={say('بيانات الوثيقة', 'Document details')}>
            <dl>
              <Fact label={say('النوع', 'Type')}>{(english ? DOC_KIND_EN : DOC_KIND)[d.kind]}</Fact>
              <Fact label={say('الرقم', 'Number')}>{d.number && <bdi>{d.number}</bdi>}</Fact>
              <Fact label={say('تاريخ الإصدار', 'Issued')}>{d.issuedAt && fmtDate(d.issuedAt, lang)}</Fact>
              <Fact label={say('آخر موعد للتقديم', 'Deadline')}>{d.deadline && fmtDate(d.deadline, lang)}</Fact>
              <Fact label={say('جهة الإصدار', 'Issued by')}>{f.organization}</Fact>
            </dl>
            <FileLink media={media[d.fileId]} label={say('', 'Download the document')} />
          </aside>
        ) : null}
      </div>
      {related.length ? (
        <section className="pg-related">
          <h2>{say('اقرأ أيضًا', 'Read next')}</h2>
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
