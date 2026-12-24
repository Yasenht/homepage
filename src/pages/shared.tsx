import { useEffect, type ReactNode } from 'react'
import { api } from '../cms/api'
import type { MediaMap } from '../cms/Blocks'
import { replaceRoute, useQuery, useRoute } from '../cms/hooks'
import { IS_DEMO, type ApiError } from '../cms/http'
import { useBase, useLang, useSay } from '../cms/lang'
import { useHead } from '../cms/site'
import type { Media, PublicItem } from '../cms/types'

export const toMap = (list: Media[]): MediaMap => Object.fromEntries(list.map((m) => [m.id, m]))
/** Posts may have no cover; their first picture stands in for it. */
export const coverOf = ({ fields }: PublicItem) => fields.coverId || fields.blocks.flatMap((b) => (b.type === 'image' ? [b.mediaId] : b.type === 'gallery' ? b.mediaIds : [])).find(Boolean) || ''
export const covers = async (items: PublicItem[]) => toMap(await api.public.media([...new Set(items.map(coverOf).filter(Boolean))]))

export function Loading() {
  const say = useSay()
  return (
    <div className="pg-loading" role="status">
      <span className="sr-only">{say('جارٍ التحميل…', 'Loading…')}</span>
      <i />
      <i />
      <i />
    </div>
  )
}

/** A list that did not load, under the heading of its page. */
export function Problem({ error, retry }: { error: ApiError; retry: () => void }) {
  const say = useSay()
  return (
    <div className="pg-note" role="alert">
      <h2>{say('تعذر التحميل', 'This did not load')}</h2>
      <p>{say(error.message, 'Check your connection, then try again.')}</p>
      <button type="button" className="pg-btn" onClick={retry}>
        {say('أعد المحاولة', 'Try again')}
      </button>
    </div>
  )
}

function Gone() {
  const base = useBase()
  const say = useSay()
  useHead({ title: say('الصفحة غير موجودة', 'Page not found'), noindex: true })
  return (
    <div className="pg-note" role="alert">
      <h1>{say('هذه الصفحة غير موجودة', 'This page does not exist')}</h1>
      <p>{say('ربما نُقل المحتوى أو أُلغي نشره.', 'It may have been moved or unpublished.')}</p>
      <a className="pg-btn" href={`${base}/search`}>
        {say('ابحث في الموقع', 'Search the site')}
      </a>
    </div>
  )
}

/** Before saying the page is missing, asks whether staff redirected its address. Mount it with the address as key. */
export function NotFound() {
  const { parts } = useRoute()
  const english = useLang() === 'en'
  // Redirects are kept once, without the language.
  const from = `/${(english ? parts.slice(1) : parts).join('/')}`
  const { data, error } = useQuery(() => api.public.redirect(from), from)
  const to = data?.to ?? ''
  const web = /^https:\/\//i.test(to)
  const known = web || to.startsWith('/')
  useEffect(() => {
    if (web) window.location.replace(to)
    else if (known) replaceRoute(english ? `/en${to}` : to)
  }, [web, known, to, english])
  return error || (data && !known) ? <Gone /> : <Loading />
}

/** A whole page that did not load. */
export function PageProblem({ error, retry }: { error: ApiError; retry: () => void }) {
  const say = useSay()
  const title = say('تعذر تحميل الصفحة', 'The page did not load')
  useHead({ title })
  return (
    <div className="pg-note" role="alert">
      <h1>{title}</h1>
      {/* The server writes its messages in Arabic. */}
      <p>{say(error.message, 'Check your connection, then try again.')}</p>
      <button type="button" className="pg-btn" onClick={retry}>
        {say('أعد المحاولة', 'Try again')}
      </button>
    </div>
  )
}

export function Nothing({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="pg-note">
      <h2>{title}</h2>
      {children}
    </div>
  )
}

export function PageHead({ title, lead, children }: { title: string; lead?: string; children?: ReactNode }) {
  useHead({ title, description: lead })
  return (
    <header className="pg-head">
      <h1>{title}</h1>
      {lead ? <p>{lead}</p> : null}
      {children}
    </header>
  )
}

export function More({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  const say = useSay()
  return total > shown ? (
    <button type="button" className="pg-btn pg-more" onClick={onMore}>
      {say('عرض المزيد', 'Show more')}
    </button>
  ) : null
}

export function DemoNote() {
  const say = useSay()
  return IS_DEMO ? <p className="pg-demo">{say('نسخة تجريبية للمراجعة، والبيانات محفوظة في هذا المتصفح فقط.', 'Demo for review. The data stays in this browser.')}</p> : null
}
