import { IS_DEMO } from './http'
import type { Lang, Media } from './types'

const TZ = 'Africa/Tripoli'

const dateFmt = new Intl.DateTimeFormat('ar-LY', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ })
const dateFmtEn = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ })
const dateTimeFmt = new Intl.DateTimeFormat('ar-LY', {
  day: 'numeric',
  month: 'long',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: TZ,
})
const dateTimeFmtEn = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: TZ })
const partsFmt = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: TZ,
})
const rel = new Intl.RelativeTimeFormat('ar-LY', { numeric: 'auto' })

/** Date-only values are anchored at noon so no time zone can move them to another day. */
const toDate = (v: string) => new Date(v.length === 10 ? `${v}T12:00:00Z` : v)

export const fmtDate = (v: string, lang: Lang = 'ar') => (lang === 'en' ? (v ? dateFmtEn.format(toDate(v)) : 'Not set') : v ? dateFmt.format(toDate(v)) : 'غير محدد')
export const fmtDateTime = (v: string, lang: Lang = 'ar') => (v ? (lang === 'en' ? dateTimeFmtEn : dateTimeFmt).format(toDate(v)) : 'غير محدد')
export const fmtNumber = (n: number, lang: Lang = 'ar') => new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'ar-LY').format(n)

export function fmtAgo(v: string) {
  if (!v) return 'لم يحدث بعد'
  const min = Math.round((toDate(v).getTime() - Date.now()) / 60000)
  if (Math.abs(min) < 1) return 'الآن'
  if (Math.abs(min) < 60) return rel.format(min, 'minute')
  if (Math.abs(min) < 1440) return rel.format(Math.round(min / 60), 'hour')
  if (Math.abs(min) < 10080) return rel.format(Math.round(min / 1440), 'day')
  return fmtDate(v)
}

export function fmtSize(bytes: number, lang: Lang = 'ar') {
  if (!bytes) return ''
  const [kb, mb] = lang === 'en' ? ['KB', 'MB'] : ['ك.ب', 'م.ب']
  return bytes < 1024 * 1024 ? `${fmtNumber(Math.ceil(bytes / 1024), lang)} ${kb}` : `${fmtNumber(Math.round(bytes / 104857.6) / 10, lang)} ${mb}`
}

/** Tripoli wall-clock value for <input type="datetime-local">. */
export function toLocalInput(iso: string) {
  if (!iso) return ''
  const p = Object.fromEntries(partsFmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/** Reads the input as Tripoli time whatever zone the staff device is in, and returns UTC. */
export function fromLocalInput(v: string) {
  if (!v) return ''
  const guess = new Date(`${v}:00Z`).getTime()
  const shown = new Date(`${toLocalInput(new Date(guess).toISOString())}:00Z`).getTime()
  return new Date(guess - (shown - guess)).toISOString()
}

/** Day key (YYYY-MM-DD) in Tripoli. */
export const dayKey = (iso: string) => toLocalInput(iso).slice(0, 10)

export function plural(n: number, one: string, two: string, few: string, many: string) {
  if (n === 1) return one
  if (n === 2) return two
  const r = n % 100
  return `${fmtNumber(n)} ${r >= 3 && r <= 10 ? few : many}`
}

/** Gives the same result as the server, which makes the slug of an item created with only a title. */
export const slugify = (s: string) =>
  s
    .normalize('NFC')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '')

/** Folds the letter variants Arabic readers type interchangeably. */
export const fold = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')

export const uid = () => Math.random().toString(36).slice(2, 10)

/** The smaller WebP copies the server stores next to every image: 480 for lists and cards, 1200 for articles. */
export const thumbnail = (media: Media, width: 480 | 1200) =>
  media.kind === 'image' && !IS_DEMO ? media.url.replace(/[^/]+$/, `${width}.webp`) : media.url

/** Only link schemes that are safe to render. */
export const safeHref = (v: string) => (/^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(v.trim()) ? v.trim() : '')

/** Length of the codes the server emails. */
export const CODE_LENGTH = 5
/** What was typed or pasted into a code field, with Arabic digits turned into Latin ones. */
export const codeDigits = (s: string) =>
  s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/\D/g, '')
    .slice(0, CODE_LENGTH)
