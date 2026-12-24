import { isEnglish } from './english'
import type { Branch, Lang } from './types'

export const BRANCH_TEXT = ['name', 'city', 'address', 'hours', 'nameEn', 'cityEn', 'addressEn', 'hoursEn', 'description', 'descriptionEn'] as const

/** The country with a little room around it: enough to catch swapped or mistyped coordinates. */
const inLibya = (lat: number, lng: number) => lat >= 19 && lat <= 33.5 && lng >= 9 && lng <= 25.5

/** What stops a branch from being saved. The server applies the same rules. */
export function checkBranch(b: Omit<Branch, 'id' | 'lat' | 'lng'> & { lat: number | null; lng: number | null }, english: boolean) {
  const e: Record<string, string> = {}
  if (!b.name.trim()) e.name = 'اكتب اسم الموقع.'
  if (!b.city.trim()) e.city = 'اكتب المدينة.'
  if (b.lat === null || b.lng === null) e.lat = 'حدد المكان على الخريطة.'
  else if (!inLibya(b.lat, b.lng)) e.lat = 'هذه النقطة خارج ليبيا. تأكد من الإحداثيات.'
  if (b.phones.some((p) => !telHref(p))) e.phones = 'اكتب كل رقم كاملًا في سطر، مثل 091 234 5678.'
  if (b.pageHref && !/^(https:\/\/|#|\/(?!\/))/.test(b.pageHref)) e.pageHref = 'يبدأ بـ https أو / أو #.'
  if (english)
    for (const k of ['name', 'city', 'address', 'hours', 'description'] as const) if (b[k]?.trim() && !isEnglish(b[`${k}En`])) e[`${k}En`] = 'اكتبه بالإنجليزية.'
  return e
}

/** A Libyan number in international form, or undefined when it is not a complete one. */
export function telHref(phone: string) {
  if (/[^\d\s()+\-.]/.test(phone)) return undefined
  const digits = phone.replace(/\D/g, '').replace(/^(00)?218/, '').replace(/^0/, '')
  return digits.length === 8 || digits.length === 9 ? `tel:+218${digits}` : undefined
}

/** Reads a point from what Google Maps gives: copied coordinates, or the long address of a place. */
export function readPoint(text: string): { lat: number; lng: number } | null {
  let s = text.trim()
  try {
    s = decodeURIComponent(s)
  } catch {
    /* a broken escape: read it as it is */
  }
  const n = '(-?\\d{1,3}(?:\\.\\d+)?)'
  // The pin of the place comes before the middle of the view, which is only near it.
  const m =
    s.match(new RegExp(`!3d${n}!4d${n}`)) ??
    s.match(new RegExp(`[?&](?:q|query|destination|ll)=${n},\\s*\\+?${n}`)) ??
    s.match(new RegExp(`@${n},${n}`)) ??
    s.match(new RegExp(`^\\(?${n}\\s*[,،\\s]\\s*${n}\\)?$`))
  return m ? { lat: Number(m[1]), lng: Number(m[2]) } : null
}

/** The branches as readers of one language see them; one without an English name waits for it. */
export const branchesIn = (list: Branch[], lang: Lang): Branch[] =>
  lang === 'ar' ? list : list.filter((b) => b.nameEn).map((b) => ({ ...b, name: b.nameEn, city: b.cityEn, address: b.addressEn, hours: b.hoursEn, description: b.descriptionEn }))

/** The server refuses fields it does not know, so the dashboard offers these only once it sends them. */
export const knowsPages = (rows: object[]) => rows.some((x) => 'mediaIds' in x)

export const directions = (b: Branch) => `https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}`
