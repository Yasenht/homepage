/** The single place that knows how the server is reached and how it wraps responses. */
import type { ErrorCode } from './types'

export class ApiError extends Error {
  status: number
  fields: Record<string, string>
  code?: ErrorCode
  constructor(status: number, message: string, fields: Record<string, string> = {}, code?: ErrorCode) {
    super(message)
    this.status = status
    this.fields = fields
    this.code = code
  }
}

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
export type Query = Record<string, string | number | boolean | undefined>
export type Transport = (method: Method, path: string, body?: unknown, query?: Query) => Promise<unknown>

export const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''
export const IS_DEMO = !API_URL

const FALLBACK: Record<number, string> = {
  401: 'انتهت جلستك. سجّل الدخول من جديد.',
  403: 'ليست لديك صلاحية لهذا الإجراء.',
  404: 'لم نجد هذا العنصر. ربما حُذف أو نُقل.',
  409: 'عدّل شخص آخر هذا العنصر بعد أن فتحته.',
  413: 'حجم الملف أكبر من المسموح.',
  429: 'محاولات كثيرة. انتظر دقيقة ثم أعد المحاولة.',
}

function csrf() {
  return document.cookie.match(/(?:^|; )csrf=([^;]+)/)?.[1] ?? ''
}

export const httpTransport: Transport = async (method, path, body, query) => {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== '') qs.set(k, String(v))
  const isForm = body instanceof FormData
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}${qs.size ? `?${qs}` : ''}`, {
      method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...(method !== 'GET' ? { 'X-CSRF-Token': csrf() } : {}),
      },
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'تعذر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة.')
  }
  // Envelope agreed in API_REQUIREMENTS.md: { status, message, data, errors, code }.
  const json = await res.json().catch(() => null)
  if (!res.ok || json?.status === false)
    throw new ApiError(res.status, json?.message || FALLBACK[res.status] || 'حدث خطأ في الخادم. أعد المحاولة بعد قليل.', json?.errors ?? {}, json?.code)
  return json?.data
}
