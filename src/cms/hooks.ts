import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from './http'

/** A mistyped address may hold a broken escape, which must not take the page down. */
const decode = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** Hash routing: works on any static host without rewrite rules. */
let last = '/'
export function readRoute() {
  const hash = window.location.hash.replace(/^#/, '')
  // A hash without a leading slash is an ordinary in-page anchor, so the current screen stays.
  if (hash.startsWith('/')) last = hash
  const raw = last
  const [path, qs = ''] = raw.split('?')
  return { path, parts: path.split('/').filter(Boolean).map(decode), query: new URLSearchParams(qs) }
}
export function useRoute() {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => {
    const on = () => setRoute(readRoute())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
export const go = (path: string) => {
  window.location.hash = path
}
/** Corrects the address without adding a history entry, so Back does not return to the old one. */
export function replaceRoute(path: string) {
  window.history.replaceState(null, '', `#${path}`)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}
/** Keeps filters in the address so a view can be reloaded or shared. */
export function setQuery(changes: Record<string, string>) {
  const { path, query } = readRoute()
  for (const [k, v] of Object.entries(changes)) {
    if (v) query.set(k, v)
    else query.delete(k)
  }
  const qs = query.toString()
  replaceRoute(`${path}${qs ? `?${qs}` : ''}`)
}

export function toApiError(e: unknown): ApiError {
  return e instanceof ApiError ? e : new ApiError(0, 'حدث خطأ غير متوقع. أعد المحاولة.')
}

/** Loads data, keeps the previous result while reloading, and ignores answers that arrive out of order. */
export function useQuery<T>(load: () => Promise<T>, key: string) {
  const [state, setState] = useState<{ key: string; data?: T; error?: ApiError; loading: boolean }>({ key: '', loading: true })
  const latest = useRef(load)
  latest.current = load
  const seq = useRef(0)
  const reload = useCallback(async () => {
    const mine = ++seq.current
    setState((s) => ({ ...s, loading: true, error: undefined }))
    try {
      const data = await latest.current()
      if (mine === seq.current) setState({ key, data, loading: false })
    } catch (e) {
      if (mine === seq.current) setState((s) => ({ ...s, error: toApiError(e), loading: false }))
    }
  }, [key])
  useEffect(() => {
    void reload()
    return () => {
      seq.current++
    }
  }, [reload])
  const setData = useCallback((data: T) => setState((s) => ({ ...s, data })), [])
  return { data: state.data, error: state.error, loading: state.loading, reload, setData }
}

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}
