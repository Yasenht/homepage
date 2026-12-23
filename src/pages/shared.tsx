import { useEffect, type ReactNode } from 'react'
import { api } from '../cms/api'
import type { MediaMap } from '../cms/Blocks'
import { replaceRoute, useQuery, useRoute } from '../cms/hooks'
import { IS_DEMO, type ApiError } from '../cms/http'
import { useHead } from '../cms/site'
import type { Media, PublicItem } from '../cms/types'

export const toMap = (list: Media[]): MediaMap => Object.fromEntries(list.map((m) => [m.id, m]))
export const covers = async (items: PublicItem[]) => toMap(await api.public.media([...new Set(items.map((x) => x.fields.coverId).filter(Boolean))]))

export function Loading() {
  return (
    <div className="pg-loading" role="status">
      <span className="sr-only">جارٍ التحميل…</span>
      <i />
      <i />
      <i />
    </div>
  )
}

/** A list that did not load, under the heading of its page. */
export function Problem({ error, retry }: { error: ApiError; retry: () => void }) {
  return (
    <div className="pg-note" role="alert">
      <h2>تعذر التحميل</h2>
      <p>{error.message}</p>
      <button type="button" className="pg-btn" onClick={retry}>
        أعد المحاولة
      </button>
    </div>
  )
}

function Gone() {
  useHead({ title: 'الصفحة غير موجودة', noindex: true })
  return (
    <div className="pg-note" role="alert">
      <h1>هذه الصفحة غير موجودة</h1>
      <p>ربما نُقل المحتوى أو أُلغي نشره.</p>
      <a className="pg-btn" href="#/search">
        ابحث في الموقع
      </a>
    </div>
  )
}

/** Before saying the page is missing, asks whether staff redirected its address. Mount it with the address as key. */
export function NotFound() {
  const { parts } = useRoute()
  const from = `/${parts.join('/')}`
  const { data, error } = useQuery(() => api.public.redirect(from), from)
  const to = data?.to ?? ''
  const web = /^https:\/\//i.test(to)
  const known = web || to.startsWith('/')
  useEffect(() => {
    if (web) window.location.replace(to)
    else if (known) replaceRoute(to)
  }, [web, known, to])
  return error || (data && !known) ? <Gone /> : <Loading />
}

/** A whole page that did not load. */
export function PageProblem({ error, retry }: { error: ApiError; retry: () => void }) {
  useHead({ title: 'تعذر تحميل الصفحة' })
  return (
    <div className="pg-note" role="alert">
      <h1>تعذر تحميل الصفحة</h1>
      <p>{error.message}</p>
      <button type="button" className="pg-btn" onClick={retry}>
        أعد المحاولة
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
  return total > shown ? (
    <button type="button" className="pg-btn pg-more" onClick={onMore}>
      عرض المزيد
    </button>
  ) : null
}

export function DemoNote() {
  return IS_DEMO ? <p className="pg-demo">نسخة تجريبية للمراجعة، والبيانات محفوظة في هذا المتصفح فقط.</p> : null
}
