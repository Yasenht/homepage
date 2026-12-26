/**
 * Demo adapter: answers the same requests as the real server, from the browser's own storage.
 * It exists so the interface can be reviewed before the backend is ready; it is never loaded when VITE_API_URL is set.
 */
import { BRANCH_TEXT, checkBranch } from './branches'
import { isBlankHome, isEnglish, missingEnglish, SETTINGS_TEXT } from './english'
import { CODE_LENGTH, dayKey, fold, slugify, uid } from './format'
import { ApiError, type Method, type Query, type Transport } from './http'
import { DOC_KIND, STATUS } from './labels'
import { allows, DEFAULT_ROLES, effectiveGrants } from './permissions'
import { demoBranches, emptyEnglish, emptyFields, seed, type DB } from './seed'
import type {
  Action,
  Activity,
  Branch,
  ContentAction,
  ContentItem,
  ContentType,
  ErrorCode,
  Fields,
  HomeConfig,
  Media,
  Message,
  Module,
  PublicItem,
  Role,
  Session,
  SettingsText,
  Status,
  Term,
  User,
} from './types'

const KEY = 'jehaz-cms-demo-v1'
const SESSION = 'jehaz-cms-session'
const TYPES: ContentType[] = ['news', 'posts', 'projects', 'pages', 'documents']

/** Every entry carries the keys of its page, always in this order: the dashboard compares drafts as text. */
const withPages = (h: HomeConfig): HomeConfig => ({
  ...h,
  sections: h.sections.map((s) => ({
    ...s,
    entries: s.entries.map(({ id, title, body, extra, mediaId, details = '', mediaIds = [], branchIds = [] }) => ({ id, title, body, extra, mediaId, details, mediaIds, branchIds })),
  })),
})

/** What the server's migration does: an empty English side, also for demo data stored before it existed. */
function complete(db: DB) {
  if (!db.homeEn) {
    const { hero, sections } = db.home.live
    const blank: HomeConfig = {
      hero: { ...hero, titleBefore: '', titleAccent: '', titleAfter: '', lead: '', primaryLabel: '', primaryHref: '', secondaryLabel: '', secondaryHref: '', places: [], workerId: '', waterId: '', rigId: '' },
      sections: sections.map(({ id }) => ({ id, visible: false, label: '', titleBefore: '', titleAccent: '', titleAfter: '', intro: '', mode: 'auto', count: 4, itemIds: [], entries: [] })),
    }
    db.homeEn = { draft: blank, live: structuredClone(blank), updatedAt: '', updatedBy: '', version: 1 }
  }
  db.menusEn ??= { header: [], footer: [] }
  for (const it of db.content)
    for (const f of [it.fields, it.live, ...(db.versions[it.id] ?? []).map((v) => v.fields)]) if (f) f.en = { ...emptyEnglish(it.type), ...f.en }
  const none = Object.fromEntries(SETTINGS_TEXT.map((k) => [k, ''])) as unknown as SettingsText
  db.settings.en = { ...none, ...db.settings.en }
  for (const t of db.terms) t.nameEn ??= ''
  if (!db.branches) {
    db.branches = demoBranches()
    for (const r of db.roles) {
      const grants = DEFAULT_ROLES.find((d) => d.id === r.id)?.grants.branches
      if (grants) r.grants.branches ??= grants
    }
  }
  const admin = db.roles.find((r) => r.id === 'sysadmin')
  if (admin) admin.grants = DEFAULT_ROLES[0].grants
  for (const b of db.branches) {
    b.description ??= ''
    b.descriptionEn ??= ''
    b.mediaIds ??= []
  }
  for (const h of [db.home, db.homeEn]) h.draft = withPages(h.draft)
  for (const h of [db.home, db.homeEn]) h.live = withPages(h.live)
  for (const m of db.media) {
    m.altEn ??= ''
    m.creditEn ??= ''
  }
  return db
}

function load(): DB {
  const raw = localStorage.getItem(KEY)
  if (raw) {
    try {
      return complete(JSON.parse(raw) as DB)
    } catch {
      /* unreadable demo data: start again */
    }
  }
  const db = complete(seed())
  store(db)
  return db
}
function store(db: DB) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    throw new ApiError(507, 'امتلأت مساحة الوضع التجريبي في المتصفح. احذف بعض الصور المرفوعة أو أعد ضبط البيانات.')
  }
}
export function resetDemo() {
  localStorage.removeItem(KEY)
}

const now = () => new Date().toISOString()
const bad = (fields: Record<string, string>, message = 'راجع الحقول المعلّمة ثم أعد المحاولة.'): never => {
  throw new ApiError(422, message, fields)
}
const missing = (): never => {
  throw new ApiError(404, 'لم نجد هذا العنصر. ربما حُذف أو نُقل.')
}

const conflict = (code: ErrorCode, message: string): never => {
  throw new ApiError(409, message, {}, code)
}
/** Signs what the scheduler does, in place of a user id. */
const SYSTEM = 'النظام'

interface Ctx {
  db: DB
  p: string[]
  q: Record<string, string>
  // The demo adapter plays the server, so it receives whatever the client sent.
  // oxlint-disable-next-line typescript/no-explicit-any
  body: any
  session: Session | null
}

function sessionOf(db: DB): Session | null {
  const user = db.users.find((u) => u.id === sessionStorage.getItem(SESSION) && u.active)
  const role = user && db.roles.find((r) => r.id === user.roleId)
  return user && role ? { user, role, grants: effectiveGrants(role, user) } : null
}
function me(c: Ctx): Session {
  if (!c.session) throw new ApiError(401, 'انتهت جلستك. سجّل الدخول من جديد.')
  return c.session
}
function need(c: Ctx, module: Module, action: Action, record?: Parameters<typeof allows>[4]) {
  const s = me(c)
  if (!allows(s.grants, s.user, module, action, record)) throw new ApiError(403, 'ليست لديك صلاحية لهذا الإجراء.')
  return s
}
function log(c: Ctx, action: string, module: Module, target: string, href = '', detail = '') {
  const entry: Activity = { id: uid(), at: now(), by: c.session?.user.id ?? '', action, module, target, href, detail }
  c.db.activity.unshift(entry)
  c.db.activity.length = Math.min(c.db.activity.length, 400)
}
function notify(c: Ctx, ids: string[], text: string, href: string) {
  for (const userId of new Set(ids))
    if (userId && userId !== c.session?.user.id) c.db.notices.unshift({ id: uid(), userId, at: now(), text, href, read: false })
}

/** What a scheduler does on the server: publish what is due. */
function tick(db: DB) {
  let changed = false
  for (const it of db.content)
    if (it.status === 'scheduled' && it.scheduledAt <= now()) {
      it.live = structuredClone(it.fields)
      it.status = 'published'
      it.publishedAt = it.publishedAt || it.scheduledAt
      it.scheduledAt = ''
      it.version++
      it.updatedAt = now()
      it.updatedBy = SYSTEM
      it.history.push({ id: uid(), by: SYSTEM, at: now(), action: 'publish', text: '' })
      const list = (db.versions[it.id] ??= [])
      list.unshift({ n: (list[0]?.n ?? 0) + 1, at: now(), by: SYSTEM, note: 'نُشرت في موعدها', fields: structuredClone(it.fields) })
      changed = true
    }
  return changed
}

const page = <T>(rows: T[], q: Record<string, string>) => {
  const offset = Number(q.offset) || 0
  const limit = Number(q.limit) || 20
  return { totalCount: rows.length, results: rows.slice(offset, offset + limit) }
}

function textOf(f: Fields) {
  return fold([f.title, f.subtitle, f.summary, f.document?.number, f.project?.city, JSON.stringify(f.blocks)].join(' '))
}

const englishText = (f: Fields) => fold(JSON.stringify([f.en, f.document?.number]))

const isPublic = (it: ContentItem) => !!it.live && (!it.live.expiresAt || it.live.expiresAt > now())
const toPublic = (it: ContentItem, fields = it.live!): PublicItem => {
  const f = structuredClone(fields)
  if (f.project && !f.project.costPublic) f.project.cost = null
  return { id: it.id, type: it.type, fields: f, publishedAt: it.publishedAt, pinned: it.pinned, featured: it.featured }
}

function find(c: Ctx) {
  const it = c.db.content.find((x) => x.type === c.p[0] && x.id === c.p[1])
  return it ?? missing()
}

function checkSlug(c: Ctx, it: ContentItem) {
  const clash = c.db.content.find((x) => x.type === it.type && x.id !== it.id && x.fields.slug === it.fields.slug)
  if (it.fields.slug && clash) bad({ slug: `هذا الرابط مستخدم في «${clash.fields.title}». اختر رابطًا آخر.` })
}
function checkReady(c: Ctx, it: ContentItem) {
  const f = it.fields
  const e: Record<string, string> = {}
  if (!f.title.trim()) e.title = 'اكتب العنوان.'
  if (!f.slug) e.slug = 'اكتب رابط الصفحة.'
  if (!f.summary.trim()) e.summary = 'اكتب ملخصًا يظهر في القوائم ونتائج البحث.'
  if (it.type === 'news' && !f.coverId) e.coverId = 'اختر صورة رئيسية للخبر.'
  if (f.news?.breaking && !f.news.breakingUntil) e.breakingUntil = 'حدد متى ينتهي ظهور الخبر العاجل.'
  if (f.document && !f.document.fileId) e.fileId = `أرفق ملف ${DOC_KIND[f.document.kind]}.`
  if (c.db.settings.language === 'ar-en') {
    const missing = missingEnglish(f)
    if (!Object.keys(e).length && Object.keys(missing).length) bad(missing, 'أكمل النصوص الإنجليزية قبل المتابعة.')
    Object.assign(e, missing)
  }
  if (Object.keys(e).length) bad(e, 'أكمل الحقول الناقصة قبل المتابعة.')
}

const ACTION_RULE: Record<ContentAction, Action> = {
  submit: 'edit',
  withdraw: 'edit',
  return: 'review',
  publish: 'publish',
  schedule: 'schedule',
  unschedule: 'schedule',
  unpublish: 'publish',
  archive: 'archive',
  trash: 'delete',
  restore: 'restore',
  duplicate: 'create',
  pin: 'publish',
  unpin: 'publish',
  feature: 'publish',
  unfeature: 'publish',
  assign: 'review',
}
const FROM: Partial<Record<ContentAction, Status[]>> = {
  submit: ['draft', 'changes_requested', 'unpublished'],
  withdraw: ['in_review'],
  return: ['in_review', 'scheduled'],
  publish: ['draft', 'in_review', 'changes_requested', 'scheduled', 'unpublished'],
  schedule: ['draft', 'in_review', 'changes_requested', 'scheduled', 'unpublished'],
  unschedule: ['scheduled'],
  restore: ['trashed', 'archived'],
}
const SAID: Record<ContentAction, string> = {
  submit: 'أرسل إلى المراجعة',
  withdraw: 'سحب من المراجعة',
  return: 'أعاد للتعديل',
  publish: 'نشر',
  schedule: 'جدول النشر',
  unschedule: 'ألغى الجدولة',
  unpublish: 'ألغى النشر',
  archive: 'أرشف',
  trash: 'نقل إلى المحذوفات',
  restore: 'استرجع',
  duplicate: 'نسخ',
  pin: 'ثبّت',
  unpin: 'ألغى التثبيت',
  feature: 'ميّز',
  unfeature: 'ألغى التمييز',
  assign: 'أسند',
}

function addVersion(c: Ctx, it: ContentItem, note: string) {
  const list = (c.db.versions[it.id] ??= [])
  list.unshift({ n: (list[0]?.n ?? 0) + 1, at: now(), by: me(c).user.id, note, fields: structuredClone(it.fields) })
  list.length = Math.min(list.length, 30)
}

function act(c: Ctx) {
  const it = find(c)
  const action = c.body.action as ContentAction
  const s = need(c, it.type, ACTION_RULE[action], it)
  if (action === 'publish' || action === 'schedule') need(c, it.type, 'approve', it)
  if (FROM[action] && !FROM[action]!.includes(it.status))
    conflict('status_conflict', `لا يمكن تنفيذ الإجراء، فحالة العنصر الآن «${STATUS[it.status]}».`)
  const href = `/${it.type}/${it.id}`
  const title = it.fields.title || 'بدون عنوان'
  const text = String(c.body.note ?? '').trim()
  const lastSubmit = it.history.findLast((h) => h.action === 'submit')?.by

  if (action === 'duplicate') {
    const copy: ContentItem = {
      ...structuredClone(it),
      id: `${it.type}-${uid()}`,
      status: 'draft',
      live: null,
      publishedAt: '',
      scheduledAt: '',
      pinned: false,
      featured: false,
      ownerId: s.user.id,
      assigneeIds: [],
      departmentId: s.user.departmentId,
      createdAt: now(),
      updatedAt: now(),
      updatedBy: s.user.id,
      version: 1,
      history: [],
    }
    copy.fields.title = `${title} (نسخة)`
    copy.fields.slug = `${it.fields.slug}-${uid().slice(0, 4)}`
    c.db.content.unshift(copy)
    addVersion(c, copy, 'نسخة من عنصر آخر')
    log(c, SAID.duplicate, it.type, title, `/${it.type}/${copy.id}`)
    return copy
  }

  if (action === 'submit' || action === 'publish' || action === 'schedule') {
    checkSlug(c, it)
    checkReady(c, it)
  }
  if ((action === 'publish' || action === 'schedule') && c.db.settings.separateApprover && (lastSubmit ?? it.ownerId) === s.user.id)
    throw new ApiError(403, 'الإعدادات تشترط أن يعتمد المحتوى شخص غير كاتبه.')

  switch (action) {
    case 'submit':
      it.status = 'in_review'
      addVersion(c, it, 'أُرسلت إلى المراجعة')
      notify(
        c,
        c.db.users
          .filter((u) => {
            const role = c.db.roles.find((r) => r.id === u.roleId)
            return u.active && role && allows(effectiveGrants(role, u), u, it.type, 'review', it)
          })
          .map((u) => u.id),
        `بانتظار مراجعتك: ${title}`,
        href,
      )
      break
    case 'withdraw':
      it.status = 'draft'
      break
    case 'return':
      if (!text) bad({ note: 'اكتب ما يحتاج إلى تعديل.' })
      it.status = 'changes_requested'
      it.scheduledAt = ''
      notify(c, [lastSubmit ?? it.ownerId, ...it.assigneeIds], `أُعيد للتعديل: ${title}`, href)
      break
    case 'publish':
      if (it.live && it.live.slug !== it.fields.slug)
        c.db.redirects.push({ id: uid(), from: `/${it.type}/${it.live.slug}`, to: `/${it.type}/${it.fields.slug}`, permanent: true })
      it.live = structuredClone(it.fields)
      it.status = 'published'
      it.publishedAt = it.publishedAt || now()
      it.scheduledAt = ''
      addVersion(c, it, 'نُشرت')
      notify(c, [lastSubmit ?? it.ownerId, ...it.assigneeIds], `نُشر: ${title}`, href)
      break
    case 'schedule':
      if (!c.body.at || c.body.at <= now()) bad({ at: 'اختر موعدًا في المستقبل.' })
      it.status = 'scheduled'
      it.scheduledAt = c.body.at
      addVersion(c, it, 'جُدولت للنشر')
      notify(c, [lastSubmit ?? it.ownerId, ...it.assigneeIds], `جُدول للنشر: ${title}`, href)
      break
    case 'unschedule':
      it.status = 'in_review'
      it.scheduledAt = ''
      break
    case 'unpublish':
      it.live = null
      it.status = 'unpublished'
      break
    case 'archive':
      it.previousStatus = it.status
      it.status = 'archived'
      it.scheduledAt = ''
      break
    case 'trash':
      if (it.live) conflict('status_conflict', 'هذا العنصر منشور. ألغِ نشره أولًا ثم احذفه.')
      it.previousStatus = it.status
      it.status = 'trashed'
      it.scheduledAt = ''
      break
    case 'restore':
      it.status = it.live ? (it.previousStatus ?? 'published') : 'draft'
      if (it.status === 'scheduled') it.status = 'draft'
      break
    case 'assign':
      if ((c.body.userIds ?? []).some((id: string) => !c.db.users.find((u) => u.id === id)?.active)) bad({ userIds: 'اختر حسابات نشطة فقط.' }, 'اختر حسابات نشطة فقط.')
      it.assigneeIds = c.body.userIds ?? []
      notify(c, it.assigneeIds, `أُسند إليك: ${title}`, href)
      break
    case 'pin':
    case 'unpin':
      it.pinned = action === 'pin'
      break
    case 'feature':
    case 'unfeature':
      it.featured = action === 'feature'
  }
  it.history.push({ id: uid(), by: s.user.id, at: now(), action, text })
  // These leave the text alone, so they must not stop the autosave of whoever is writing.
  if (!['pin', 'unpin', 'feature', 'unfeature', 'assign'].includes(action)) it.version++
  it.updatedAt = now()
  it.updatedBy = s.user.id
  log(c, SAID[action], it.type, title, href, text)
  return it
}

function usage(db: DB, mediaId: string) {
  const has = (v: unknown) => JSON.stringify(v ?? null).includes(`"${mediaId}"`)
  return [
    ...db.content
      .filter((it) => has(it.fields) || has(it.live))
      .map((it) => ({ label: it.fields.title || 'بدون عنوان', href: `/${it.type}/${it.id}`, live: has(it.live) })),
    ...(has(db.home) ? [{ label: 'الصفحة الرئيسية', href: '/home', live: has(db.home.live) }] : []),
    ...(has(db.homeEn) ? [{ label: 'الصفحة الإنجليزية', href: '/home', live: has(db.homeEn!.live) }] : []),
    ...(db.branches ?? []).filter((b) => has(b.mediaIds)).map((b) => ({ label: b.name, href: '/branches', live: b.visible })),
    ...(has([db.settings.logoId, db.settings.faviconId]) ? [{ label: 'إعدادات الموقع', href: '/settings', live: true }] : []),
  ]
}

const readUrl = (f: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = no
    r.readAsDataURL(f)
  })

async function upload(c: Ctx): Promise<Media> {
  const s = need(c, 'media', 'create')
  const file = (c.body as FormData).get('file') as File
  if (file.type.startsWith('video/')) bad({ file: 'لا تُرفع ملفات الفيديو.' }, 'لا تُرفع ملفات الفيديو.')
  const kind = file.type.startsWith('image/') ? 'image' : 'document'
  let url = ''
  let width = 0
  let height = 0
  if (kind === 'image') {
    const bmp = await createImageBitmap(file).catch(() => bad({ file: 'الملف ليس صورة صالحة.' }, 'الملف ليس صورة صالحة.'))
    const k = Math.min(1, 900 / Math.max(bmp.width, bmp.height))
    width = Math.round(bmp.width * k)
    height = Math.round(bmp.height * k)
    const cv = document.createElement('canvas')
    cv.width = width
    cv.height = height
    cv.getContext('2d')!.drawImage(bmp, 0, 0, width, height)
    url = cv.toDataURL('image/webp', 0.75)
  } else if (file.size < 300_000) url = await readUrl(file)
  const m: Media = {
    id: `m-${uid()}`,
    kind,
    name: file.name,
    url,
    alt: '',
    credit: '',
    folder: String((c.body as FormData).get('folder') ?? '') || 'صور عامة',
    size: file.size,
    width,
    height,
    focal: { x: 50, y: 50 },
    createdAt: now(),
    createdBy: s.user.id,
  }
  c.db.media.unshift(m)
  log(c, 'رفع ملفًا', 'media', file.name, '/media')
  return m
}

function listContent(c: Ctx) {
  const type = c.p[0] as ContentType
  const s = need(c, type, 'view')
  const { q } = c
  const view = q.view || 'active'
  const needle = fold(q.search ?? '')
  const rows = c.db.content.filter(
    (it) =>
      it.type === type &&
      allows(s.grants, s.user, type, 'view', it) &&
      (view === 'trashed'
        ? it.status === 'trashed'
        : view === 'archived'
          ? it.status === 'archived'
          : it.status !== 'trashed' && it.status !== 'archived') &&
      (!q.status || (q.status === 'live' ? !!it.live : it.status === q.status)) &&
      (!q.categoryId || it.fields.categoryId === q.categoryId) &&
      (!q.projectStatus || it.fields.project?.status === q.projectStatus) &&
      (!q.kind || it.fields.document?.kind === q.kind) &&
      (!needle || textOf(it.fields).includes(needle)),
  )
  const key = (q.sort || '-updatedAt').replace('-', '')
  const dir = (q.sort || '-updatedAt').startsWith('-') ? -1 : 1
  const val = (it: ContentItem) => (key === 'title' ? it.fields.title : key === 'publishedAt' ? it.publishedAt : it.updatedAt)
  rows.sort((a, b) => val(a).localeCompare(val(b), 'ar') * dir)
  return page(rows, q)
}

function listPublic(c: Ctx) {
  const { q } = c
  const needle = fold(q.search ?? '')
  const ids = q.ids?.split(',')
  let rows = c.db.content
    .filter((it) => it.type === c.p[0] && isPublic(it))
    .map((it) => toPublic(it))
    .filter(
      (x) =>
        (!ids || ids.includes(x.id)) &&
        (!q.categoryId || x.fields.categoryId === q.categoryId) &&
        (!q.regionId || x.fields.project?.regionId === q.regionId) &&
        (!q.projectStatus || x.fields.project?.status === q.projectStatus) &&
        (!q.kind || x.fields.document?.kind === q.kind) &&
        (!q.from || dayKey(x.publishedAt) >= q.from) &&
        (!q.to || dayKey(x.publishedAt) <= q.to) &&
        (!q.breaking || (!!x.fields.news?.breaking && x.fields.news.breakingUntil > now())) &&
        (q.lang !== 'en' || !!x.fields.en?.title.trim()) &&
        (!q.onHome || x.fields.news?.onHome !== false) &&
        (!q.exclude || x.id !== q.exclude) &&
        (!needle || (!x.fields.noindex && (q.lang === 'en' ? englishText(x.fields) : textOf(x.fields)).includes(needle))),
    )
  rows.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt))
  if (ids) rows = ids.map((i) => rows.find((r) => r.id === i)).filter((r) => !!r)
  return page(rows, q)
}

type Handler = (c: Ctx) => unknown
const routes: [Method, RegExp, Handler][] = []
const on = (method: Method, path: string, h: Handler) =>
  routes.push([method, new RegExp(`^${path.replace(/:\w+/g, '([^/]+)')}$`), h])

/* ---------- Sign-in ---------- */
/** Kept as typed only because this is a demo; the server stores a hash. */
const temporaryPasswords = (db: DB) => (db.temporaryPasswords ??= {})
const issueTemporary = (db: DB, id: string) => {
  const letters = '23456789abcdefghjkmnpqrstuvwxyz'
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => letters[b % letters.length]).join('')
  return (temporaryPasswords(db)[id] = raw.match(/.{4}/g)!.join('-'))
}
on('POST', '/auth/login', (c) => {
  const u = c.db.users.find((x) => x.email === String(c.body.email).trim().toLowerCase())
  if (!u || !c.body.password) throw new ApiError(401, 'البريد أو كلمة المرور غير صحيحة.')
  if (!u.active) throw new ApiError(403, 'هذا الحساب موقوف. تواصل مع مدير النظام.')
  const temporary = temporaryPasswords(c.db)[u.id]
  if (u.pending && c.body.password !== temporary) throw new ApiError(401, 'البريد أو كلمة المرور غير صحيحة.')
  if (u.pending || u.twoFactor || c.db.settings.requireTwoFactor) return { twoFactor: true, challenge: u.id, firstLogin: u.pending }
  sessionStorage.setItem(SESSION, u.id)
  u.lastSeen = now()
  return { twoFactor: false, session: sessionOf(c.db) }
})
on('POST', '/auth/verify', (c) => {
  const wrong = `الرمز مكوّن من ${CODE_LENGTH} أرقام.`
  if (!new RegExp(`^\\d{${CODE_LENGTH}}$`).test(c.body.code)) bad({ code: wrong }, wrong)
  if (c.db.users.find((u) => u.id === c.body.challenge)?.pending) return { setup: c.body.challenge }
  sessionStorage.setItem(SESSION, c.body.challenge)
  return sessionOf(c.db)
})
on('POST', '/auth/resend', (c) => ({ challenge: c.body.challenge }))
on('POST', '/auth/activate', (c) => {
  const u = c.db.users.find((x) => x.id === c.body.token && x.pending) ?? missing()
  const { password } = c.body
  if (String(password).length < 12) bad({ password: 'استخدم 12 حرفًا على الأقل.' })
  if (password === temporaryPasswords(c.db)[u.id]) bad({ password: 'اختر كلمة مرور غير المؤقتة.' })
  u.pending = false
  u.lastSeen = now()
  delete temporaryPasswords(c.db)[u.id]
  sessionStorage.setItem(SESSION, u.id)
  return sessionOf(c.db)
})
on('POST', '/auth/forgot', () => null)
on('POST', '/auth/reset', () => null)
on('POST', '/auth/logout', () => {
  sessionStorage.removeItem(SESSION)
  return null
})
on('GET', '/auth/me', me)
on('POST', '/auth/password', (c) => {
  me(c)
  if (String(c.body.next).length < 12) bad({ next: 'استخدم 12 حرفًا على الأقل.' })
  return null
})
on('POST', '/auth/two-factor', (c) => {
  const u = c.db.users.find((x) => x.id === me(c).user.id)!
  u.twoFactor = !!c.body.enabled
  return u
})
on('GET', '/auth/sessions', (c) => {
  me(c)
  return [{ id: 'current', device: 'هذا المتصفح', lastSeen: now(), current: true }]
})
on('DELETE', '/auth/sessions/:id', () => null)

/* ---------- Dashboard ---------- */
on('GET', '/admin/dashboard', (c) => {
  const s = me(c)
  const see = c.db.content.filter(
    (it) => it.status !== 'trashed' && it.status !== 'archived' && allows(s.grants, s.user, it.type, 'view', it),
  )
  const count = (st: Status) => see.filter((it) => it.status === st).length
  const msgs = s.grants.messages?.view ? c.db.messages.filter((m) => allows(s.grants, s.user, 'messages', 'view', m)) : []
  const mine = (it: ContentItem) => it.ownerId === s.user.id || it.assigneeIds.includes(s.user.id)
  return {
    counts: TYPES.filter((t) => s.grants[t]?.view).map((type) => {
      const rows = see.filter((it) => it.type === type)
      return { type, total: rows.length, published: rows.filter((it) => it.live).length }
    }),
    pipeline: {
      draft: count('draft'),
      in_review: count('in_review'),
      changes_requested: count('changes_requested'),
      scheduled: count('scheduled'),
      published: count('published'),
    },
    waiting: see.filter((it) => it.status === 'in_review' && allows(s.grants, s.user, it.type, 'review', it)),
    mine: see.filter((it) => mine(it) && (it.status === 'changes_requested' || it.status === 'draft')).slice(0, 6),
    upcoming: see.filter((it) => it.status === 'scheduled').sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
    users: s.grants.users?.view ? c.db.users.filter((u) => u.active).length : null,
    messages: msgs.filter((m) => m.status === 'new').slice(0, 4),
    newMessages: msgs.filter((m) => m.status === 'new').length,
    activity: s.grants.activity?.view ? c.db.activity.slice(0, 6) : c.db.activity.filter((a) => a.by === s.user.id).slice(0, 6),
  }
})

/* ---------- Content ---------- */
on('GET', '/admin/reviews', (c) => {
  const s = me(c)
  const rows = c.db.content.filter((it) => it.status === 'in_review' && allows(s.grants, s.user, it.type, 'review', it))
  return page(rows, { limit: '100' })
})
on('GET', '/admin/calendar', (c) => {
  const s = me(c)
  return c.db.content.filter((it) => {
    const at = it.scheduledAt || it.publishedAt
    return at && it.status !== 'trashed' && allows(s.grants, s.user, it.type, 'view', it) && dayKey(at) >= c.q.from && dayKey(at) <= c.q.to
  })
})
on('GET', '/admin/content/:type', listContent)
on('POST', '/admin/content/:type', (c) => {
  const type = c.p[0] as ContentType
  const s = need(c, type, 'create')
  const f: Fields = { ...emptyFields(type), author: s.user.name, ...c.body.fields, en: { ...emptyEnglish(type), ...c.body.fields?.en } }
  f.slug = f.slug || slugify(f.title) || uid()
  const it: ContentItem = {
    id: `${type}-${uid()}`,
    type,
    fields: f,
    status: 'draft',
    live: null,
    publishedAt: '',
    scheduledAt: '',
    pinned: false,
    featured: false,
    ownerId: s.user.id,
    assigneeIds: [],
    departmentId: s.user.departmentId,
    createdAt: now(),
    updatedAt: now(),
    updatedBy: s.user.id,
    version: 1,
    history: [],
  }
  checkSlug(c, it)
  c.db.content.unshift(it)
  addVersion(c, it, 'النسخة الأولى')
  log(c, 'أنشأ', type, f.title, `/${type}/${it.id}`)
  return it
})
on('GET', '/admin/content/:type/:id', (c) => {
  const it = find(c)
  const s = need(c, it.type, 'view', it)
  const lock = c.db.locks[it.id]
  return { item: it, lockedBy: lock && lock.until > Date.now() && lock.userId !== s.user.id ? lock.userId : '' }
})
on('PATCH', '/admin/content/:type/:id', (c) => {
  const it = find(c)
  const s = need(c, it.type, 'edit', it)
  if (c.body.version !== it.version) {
    const who = c.db.users.find((u) => u.id === it.updatedBy)?.name ?? 'شخص آخر'
    conflict('version_conflict', `حفظ ${who} نسخة أحدث بعد أن فتحت هذا العنصر.`)
  }
  if (it.status === 'scheduled') conflict('status_conflict', 'هذا العنصر مجدول. ألغِ الجدولة قبل تعديله.')
  if (it.status === 'archived' || it.status === 'trashed') conflict('status_conflict', `هذا العنصر في ${it.status === 'archived' ? 'الأرشيف' : 'المحذوفات'}. استرجعه قبل تعديله.`)
  const reviewer = allows(s.grants, s.user, it.type, 'review', it)
  if (it.status === 'in_review' && !reviewer) conflict('status_conflict', 'هذا العنصر قيد المراجعة. اسحبه أولًا ثم عدّله.')
  // Opening an item saves nothing new, and must not turn a published one into a draft.
  if (c.body.autosave && JSON.stringify(c.body.fields) === JSON.stringify(it.fields)) return it
  const before = it.fields.slug
  it.fields = c.body.fields
  if (it.fields.slug !== before) {
    try {
      checkSlug(c, it)
    } catch (e) {
      it.fields.slug = before
      throw e
    }
  }
  // A change to something public becomes a separate draft; `live` stays as it was.
  if (it.status === 'published') it.status = 'draft'
  it.version++
  it.updatedAt = now()
  it.updatedBy = s.user.id
  if (!c.body.autosave) {
    addVersion(c, it, 'حفظ يدوي')
    log(c, 'عدّل', it.type, it.fields.title, `/${it.type}/${it.id}`)
  }
  return it
})
on('POST', '/admin/content/:type/:id/actions', act)
on('DELETE', '/admin/content/:type/:id', (c) => {
  const it = find(c)
  need(c, it.type, 'purge', it)
  if (it.status !== 'trashed') conflict('status_conflict', 'انقل هذا العنصر إلى المحذوفات أولًا.')
  c.db.content = c.db.content.filter((x) => x !== it)
  delete c.db.versions[it.id]
  log(c, 'حذف نهائيًا', it.type, it.fields.title || 'بدون عنوان', `/${it.type}?view=trashed`)
  return null
})
on('GET', '/admin/content/:type/:id/versions', (c) => {
  const it = find(c)
  need(c, it.type, 'view', it)
  return c.db.versions[it.id] ?? []
})
on('POST', '/admin/content/:type/:id/versions/:n/restore', (c) => {
  const it = find(c)
  const s = need(c, it.type, 'edit', it)
  if (c.body.version !== it.version) conflict('version_conflict', 'تغيّر العنصر بعد أن فتحته. أعد تحميله ثم استرجع النسخة.')
  const v = c.db.versions[it.id]?.find((x) => x.n === Number(c.p[2])) ?? missing()
  it.fields = structuredClone(v.fields)
  it.status = 'draft'
  it.scheduledAt = ''
  it.version++
  it.updatedAt = now()
  it.updatedBy = s.user.id
  addVersion(c, it, `استرجاع النسخة ${v.n}`)
  log(c, `استرجع النسخة ${v.n}`, it.type, it.fields.title, `/${it.type}/${it.id}`)
  return it
})
on('POST', '/admin/content/:type/:id/lock', (c) => {
  const it = find(c)
  const s = need(c, it.type, 'edit', it)
  const lock = c.db.locks[it.id]
  if (lock && lock.until > Date.now() && lock.userId !== s.user.id) return { lockedBy: lock.userId }
  c.db.locks[it.id] = { userId: s.user.id, until: Date.now() + 60_000 }
  return { lockedBy: '' }
})
on('DELETE', '/admin/content/:type/:id/lock', (c) => {
  if (c.db.locks[c.p[1]]?.userId === c.session?.user.id) delete c.db.locks[c.p[1]]
  return null
})

/* ---------- Homepage and menus ---------- */
/** The Arabic and the English side work alike and are stored apart. */
const SIDES = [
  { path: '', home: 'home', menus: 'menus', name: 'الصفحة الرئيسية', menusName: 'قوائم الموقع' },
  { path: '/en', home: 'homeEn', menus: 'menusEn', name: 'الصفحة الإنجليزية', menusName: 'قوائم الصفحة الإنجليزية' },
] as const
for (const side of SIDES) {
  const home = (c: Ctx) => c.db[side.home]!
  const state = (c: Ctx) => ({ ...home(c), dirty: JSON.stringify(home(c).draft) !== JSON.stringify(home(c).live) })
  const write = (c: Ctx, action: Action, run: () => void, said: string) => {
    const s = need(c, 'home', action)
    if (c.body.version !== home(c).version) conflict('version_conflict', 'عدّل شخص آخر الصفحة الرئيسية بعد أن فتحتها.')
    run()
    home(c).version++
    home(c).updatedAt = now()
    home(c).updatedBy = s.user.id
    log(c, said, 'home', side.name, '/home')
    return state(c)
  }
  on('GET', `/admin/home${side.path}`, (c) => (need(c, 'home', 'view'), state(c)))
  on('PUT', `/admin/home${side.path}`, (c) => write(c, 'edit', () => (home(c).draft = withPages(c.body.draft)), 'عدّل مسودة'))
  on('POST', `/admin/home${side.path}/publish`, (c) => write(c, 'publish', () => (home(c).live = structuredClone(home(c).draft)), 'نشر'))
  on('POST', `/admin/home${side.path}/discard`, (c) => write(c, 'edit', () => (home(c).draft = structuredClone(home(c).live)), 'تجاهل تعديلات'))
  on('GET', `/admin/menus${side.path}`, (c) => (need(c, 'menus', 'view'), c.db[side.menus]))
  on('PUT', `/admin/menus${side.path}`, (c) => {
    need(c, 'menus', 'edit')
    c.db[side.menus] = c.body
    log(c, 'عدّل', 'menus', side.menusName, '/menus')
    return c.body
  })
  on('GET', `/public/home${side.path}`, (c) => {
    if (c.q.preview) return (need(c, 'home', 'view'), home(c).draft)
    return isBlankHome(home(c).live) ? missing() : home(c).live
  })
  on('GET', `/public/menus${side.path}`, (c) => c.db[side.menus])
}

/* ---------- Media ---------- */
on('GET', '/admin/media', (c) => {
  need(c, 'media', 'view')
  const s = fold(c.q.search ?? '')
  return page(
    c.db.media.filter(
      (m) =>
        (!c.q.kind || m.kind === c.q.kind) &&
        (!c.q.folder || m.folder === c.q.folder) &&
        (!c.q.missingAlt || (m.kind === 'image' && !m.alt)) &&
        (!s || fold(`${m.name} ${m.alt} ${m.credit}`).includes(s)),
    ),
    c.q,
  )
})
on('GET', '/admin/media/folders', (c) => (need(c, 'media', 'view'), [...new Set(c.db.media.map((m) => m.folder))]))
on('POST', '/admin/media', upload)
on('PATCH', '/admin/media/:id', (c) => {
  need(c, 'media', 'edit')
  const m = c.db.media.find((x) => x.id === c.p[0]) ?? missing()
  const next = { ...m, ...c.body } as Media
  if (c.db.settings.language === 'ar-en') {
    const e: Record<string, string> = {}
    if (next.alt.trim() && !isEnglish(next.altEn)) e.altEn = 'اكتب وصف الصورة بالإنجليزية.'
    if (next.credit.trim() && !isEnglish(next.creditEn)) e.creditEn = 'اكتب المصدر بالإنجليزية.'
    if (Object.keys(e).length) bad(e)
  }
  return Object.assign(m, next)
})
on('GET', '/admin/media/:id/usage', (c) => (need(c, 'media', 'view'), usage(c.db, c.p[0])))
on('DELETE', '/admin/media/:id', (c) => {
  need(c, 'media', 'delete')
  if (usage(c.db, c.p[0]).some((u) => u.live)) throw new ApiError(409, 'هذا الملف مستخدم في محتوى منشور. استبدله هناك أولًا.')
  c.db.media = c.db.media.filter((m) => m.id !== c.p[0])
  return null
})

/* ---------- Messages ---------- */
const message = (c: Ctx, action: Action) => {
  const m = c.db.messages.find((x) => x.id === c.p[0]) ?? missing()
  need(c, 'messages', action, m)
  return m
}
on('GET', '/admin/messages', (c) => {
  const s = need(c, 'messages', 'view')
  const t = fold(c.q.search ?? '')
  return page(
    c.db.messages.filter(
      (m) =>
        allows(s.grants, s.user, 'messages', 'view', m) &&
        (!c.q.status || m.status === c.q.status) &&
        (!c.q.kind || m.kind === c.q.kind) &&
        (!t || fold(`${m.ref} ${m.subject} ${m.name} ${m.city} ${m.body}`).includes(t)),
    ),
    c.q,
  )
})
on('GET', '/admin/messages/:id', (c) => message(c, 'view'))
on('PATCH', '/admin/messages/:id', (c) => {
  const m = message(c, 'edit')
  if (c.body.assigneeId && !c.db.users.find((u) => u.id === c.body.assigneeId)?.active) bad({ assigneeId: 'اختر حسابًا نشطًا.' }, 'اختر حسابًا نشطًا.')
  Object.assign(m, c.body)
  if (c.body.assigneeId) notify(c, [c.body.assigneeId], `أُسندت إليك الرسالة ${m.ref}`, `/messages/${m.id}`)
  log(c, 'حدّث', 'messages', m.ref, `/messages/${m.id}`)
  return m
})
on('POST', '/admin/messages/:id/replies', (c) => {
  const m = message(c, 'edit')
  if (m.status === 'closed') conflict('status_conflict', 'هذه الرسالة مغلقة. غيّر حالتها قبل الرد.')
  if (!String(c.body.text).trim()) bad({ text: 'اكتب نص الرد.' })
  m.thread.push({ id: uid(), at: now(), by: me(c).user.id, text: c.body.text, internal: !!c.body.internal })
  if (!c.body.internal) m.status = 'answered'
  else if (m.status === 'new') m.status = 'open'
  log(c, c.body.internal ? 'أضاف ملاحظة' : 'رد على', 'messages', m.ref, `/messages/${m.id}`)
  return m
})

on('DELETE', '/admin/messages/:id', (c) => {
  const m = message(c, 'delete')
  c.db.messages = c.db.messages.filter((x) => x !== m)
  log(c, 'حذف رسالة', 'messages', m.ref, '/messages')
  return null
})

/* ---------- Taxonomies, users, roles ---------- */
on('GET', '/admin/taxonomies', (c) => (me(c), c.db.terms))
const saveTerm = (c: Ctx) => {
  need(c, 'taxonomies', c.p[0] ? 'edit' : 'create')
  const name = String(c.body.name ?? '').trim()
  if (!name) bad({ name: 'اكتب الاسم.' })
  const nameEn = String(c.body.nameEn ?? '').trim()
  if (!isEnglish(nameEn) && c.body.kind !== 'department' && c.db.settings.language === 'ar-en') bad({ nameEn: 'اكتب الاسم بالإنجليزية.' })
  if (c.db.terms.some((t) => t.kind === c.body.kind && t.id !== c.p[0] && fold(t.name) === fold(name)))
    bad({ name: 'هذا الاسم موجود من قبل.' })
  const old = c.db.terms.find((t) => t.id === c.p[0])
  if (old) return Object.assign(old, c.body, { name, nameEn })
  const t: Term = { id: `t-${uid()}`, kind: c.body.kind, name, nameEn, scope: c.body.scope ?? '' }
  c.db.terms.push(t)
  return t
}
on('POST', '/admin/taxonomies', saveTerm)
on('PATCH', '/admin/taxonomies/:id', saveTerm)
on('DELETE', '/admin/taxonomies/:id', (c) => {
  need(c, 'taxonomies', 'delete')
  const tid = c.p[0]
  const used =
    c.db.content.filter((it) => JSON.stringify([it.fields, it.live]).includes(`"${tid}"`) || it.departmentId === tid).length +
    c.db.users.filter((u) => u.departmentId === tid).length
  if (used) throw new ApiError(409, `لا يمكن الحذف، فالعنصر مستخدم في ${used} سجل. غيّره هناك أولًا.`)
  c.db.terms = c.db.terms.filter((t) => t.id !== tid)
  return null
})
/* ---------- Branches ---------- */
const branches = (c: Ctx) => c.db.branches!
const saveBranch = (c: Ctx) => {
  need(c, 'branches', c.p[0] ? 'edit' : 'create')
  const list = branches(c)
  const old = c.p[0] ? (list.find((b) => b.id === c.p[0]) ?? missing()) : undefined
  const next = { mediaIds: [], ...old, ...c.body, id: old?.id ?? `br-${uid()}` } as Branch
  for (const k of BRANCH_TEXT) next[k] = (next[k] ?? '').trim()
  const e = checkBranch(next, c.db.settings.language === 'ar-en')
  if (Object.keys(e).length) bad(e)
  if (old?.isMain && !next.isMain) conflict('status_conflict', 'لا بد من موقع رئيسي. افتح الموقع الآخر واجعله رئيسيًا.')
  if (!list.length) next.isMain = true
  if (next.isMain) for (const b of list) b.isMain = false
  if (old) Object.assign(old, next)
  else list.push(next)
  log(c, old ? 'عدّل موقع خدمة' : 'أضاف موقع خدمة', 'branches', next.name, '/branches')
  return next
}
on('GET', '/admin/branches', (c) => (need(c, 'branches', 'view'), branches(c)))
on('POST', '/admin/branches', saveBranch)
on('PUT', '/admin/branches/order', (c) => {
  need(c, 'branches', 'edit')
  const ids: string[] = c.body.ids ?? []
  const list = branches(c)
  if (ids.length !== list.length || !list.every((b) => ids.includes(b.id))) conflict('version_conflict', 'تغيّرت قائمة المواقع. حدّث الصفحة ثم أعد الترتيب.')
  c.db.branches = ids.map((x) => list.find((b) => b.id === x)!)
  return c.db.branches
})
on('PATCH', '/admin/branches/:id', saveBranch)
on('DELETE', '/admin/branches/:id', (c) => {
  need(c, 'branches', 'delete')
  const b = branches(c).find((x) => x.id === c.p[0]) ?? missing()
  if (b.isMain && branches(c).length > 1) conflict('status_conflict', 'هذا هو الموقع الرئيسي. اجعل موقعًا آخر رئيسيًا ثم احذفه.')
  c.db.branches = branches(c).filter((x) => x !== b)
  log(c, 'حذف موقع خدمة', 'branches', b.name, '/branches')
  return null
})
on('GET', '/admin/users/names', (c) => (me(c), c.db.users.map(({ id, name, active }) => ({ id, name, active }))))
on('GET', '/admin/users', (c) => (need(c, 'users', 'view'), c.db.users.filter((u) => u.roleId)))
const saveUser = (c: Ctx) => {
  const s = need(c, 'users', c.p[0] ? 'edit' : 'create')
  const old = c.db.users.find((u) => u.id === c.p[0])
  const next = { ...old, ...c.body } as User
  const e: Record<string, string> = {}
  if (!next.name?.trim()) e.name = 'اكتب الاسم.'
  if (!/^\S+@\S+\.\S+$/.test(next.email ?? '')) e.email = 'اكتب بريدًا صحيحًا مثل name@example.ly.'
  else if (c.db.users.some((u) => u.id !== c.p[0] && u.email === next.email)) e.email = 'هذا البريد مسجل لحساب آخر.'
  if (!next.roleId) e.roleId = 'اختر الدور.'
  if (Object.keys(e).length) bad(e)
  if (old && old.id === s.user.id && (!next.active || next.roleId !== old.roleId))
    throw new ApiError(409, 'لا يمكنك إيقاف حسابك أو تغيير دورك بنفسك.')
  if (old) {
    Object.assign(old, c.body)
    log(c, 'عدّل حساب', 'users', old.name, '/users')
    return old
  }
  const u: User = { ...next, id: uid(), active: true, twoFactor: false, pending: true, lastSeen: '', overrides: next.overrides ?? [] }
  c.db.users.push(u)
  log(c, 'أنشأ حساب', 'users', u.name, '/users')
  return { user: u, temporaryPassword: issueTemporary(c.db, u.id) }
}
on('POST', '/admin/users', saveUser)
on('PATCH', '/admin/users/:id', saveUser)
on('POST', '/admin/users/:id/temporary-password', (c) => {
  need(c, 'users', 'edit')
  const u = c.db.users.find((x) => x.id === c.p[0]) ?? missing()
  if (!u.pending) throw new ApiError(409, 'فعّل صاحب الحساب حسابه. أرسل له رابط استعادة.')
  log(c, 'أصدر كلمة مرور مؤقتة إلى', 'users', u.name, '/users')
  return { temporaryPassword: issueTemporary(c.db, u.id) }
})
// A deleted account keeps its name, for what it did, and loses everything else.
on('DELETE', '/admin/users/:id', (c) => {
  const s = need(c, 'users', 'delete')
  const u = c.db.users.find((x) => x.id === c.p[0] && x.roleId) ?? missing()
  if (u.id === s.user.id) conflict('status_conflict', 'لا يمكنك حذف حسابك بنفسك.')
  Object.assign(u, { email: '', roleId: '', departmentId: '', active: false, twoFactor: false, overrides: [] })
  for (const it of c.db.content) it.assigneeIds = it.assigneeIds.filter((x) => x !== u.id)
  for (const m of c.db.messages) if (m.assigneeId === u.id) m.assigneeId = ''
  log(c, 'حذف حساب', 'users', u.name, '/users')
  return null
})
on('POST', '/admin/users/:id/send-reset', (c) => {
  need(c, 'users', 'edit')
  throw new ApiError(501, 'إرسال البريد يحتاج إلى الخادم، وهو غير متاح في الوضع التجريبي.')
})
on('GET', '/admin/roles', (c) => (need(c, 'roles', 'view'), c.db.roles))
const saveRole = (c: Ctx) => {
  need(c, 'roles', c.p[0] ? 'edit' : 'create')
  if (!String(c.body.name ?? '').trim()) bad({ name: 'اكتب اسم الدور.' })
  if (c.p[0] === 'sysadmin') throw new ApiError(409, 'صلاحيات مدير النظام ثابتة حتى لا يفقد الجميع الوصول.')
  const old = c.db.roles.find((r) => r.id === c.p[0])
  log(c, old ? 'عدّل دور' : 'أنشأ دور', 'roles', c.body.name, '/roles')
  if (old) return Object.assign(old, c.body)
  const r: Role = { id: uid(), name: c.body.name, description: c.body.description ?? '', system: false, grants: c.body.grants ?? {} }
  c.db.roles.push(r)
  return r
}
on('POST', '/admin/roles', saveRole)
on('PATCH', '/admin/roles/:id', saveRole)
on('DELETE', '/admin/roles/:id', (c) => {
  need(c, 'roles', 'delete')
  const role = c.db.roles.find((r) => r.id === c.p[0]) ?? missing()
  if (role.system) throw new ApiError(409, 'الأدوار الأساسية لا تُحذف.')
  if (c.db.users.some((u) => u.roleId === role.id)) throw new ApiError(409, 'هناك مستخدمون بهذا الدور. انقلهم إلى دور آخر أولًا.')
  c.db.roles = c.db.roles.filter((r) => r !== role)
  return null
})

/* ---------- Activity, notifications, settings ---------- */
on('GET', '/admin/activity', (c) => {
  need(c, 'activity', 'view')
  const t = fold(c.q.search ?? '')
  return page(
    c.db.activity.filter(
      (a) =>
        (!c.q.module || a.module === c.q.module) &&
        (!c.q.userId || a.by === c.q.userId) &&
        (!t || fold(`${a.action} ${a.target} ${a.detail}`).includes(t)),
    ),
    c.q,
  )
})
on('GET', '/admin/notifications', (c) => {
  const s = me(c)
  return c.db.notices.filter((x) => x.userId === s.user.id).slice(0, 30)
})
on('POST', '/admin/notifications/read', (c) => {
  const s = me(c)
  for (const x of c.db.notices) if (x.userId === s.user.id) x.read = true
  return null
})
on('GET', '/admin/settings', (c) => (me(c), c.db.settings))
on('PATCH', '/admin/settings', (c) => {
  need(c, 'settings', 'edit')
  if (c.body.siteName !== undefined && !c.body.siteName.trim()) bad({ siteName: 'اكتب اسم الموقع.' })
  for (const k of ['mailFrom', 'mailHost'] as const)
    if (c.body[k] !== undefined && c.body[k] !== c.db.settings[k]) bad({ [k]: 'يُضبط هذا الحقل على الخادم.' })
  const next = { ...c.db.settings, ...c.body, en: { ...c.db.settings.en, ...c.body.en } }
  if (next.language === 'ar-en') {
    const missing = SETTINGS_TEXT.filter((k) => (k in c.body || k in (c.body.en ?? {})) && next[k].trim() && !isEnglish(next.en[k]))
    if (missing.length) bad(Object.fromEntries(missing.map((k) => [`en.${k}`, 'اكتبه بالإنجليزية.'])))
  }
  c.db.settings = next
  log(c, 'عدّل', 'settings', 'إعدادات الموقع', '/settings')
  return c.db.settings
})
on('GET', '/admin/redirects', (c) => (need(c, 'settings', 'view'), c.db.redirects))
on('POST', '/admin/redirects', (c) => {
  need(c, 'settings', 'edit')
  const e: Record<string, string> = {}
  if (!/^\/\S+/.test(c.body.from)) e.from = 'ابدأ المسار القديم بعلامة / مثل ‎/old-page.'
  if (!/^(\/|https:\/\/)\S*/.test(c.body.to)) e.to = 'اكتب مسارًا يبدأ بعلامة / أو رابط https.'
  for (let next = c.body.to, i = 0; next && i < 20; i++) {
    if (next === c.body.from) e.to = 'هذا التحويل يعود إلى المسار نفسه.'
    next = c.db.redirects.find((r) => r.from === next)?.to
  }
  if (c.db.redirects.some((r) => r.from === c.body.from)) e.from = 'لهذا المسار تحويل من قبل.'
  if (Object.keys(e).length) bad(e)
  const r = { ...c.body, id: uid() }
  c.db.redirects.push(r)
  return r
})
on('DELETE', '/admin/redirects/:id', (c) => {
  need(c, 'settings', 'edit')
  c.db.redirects = c.db.redirects.filter((r) => r.id !== c.p[0])
  return null
})

/* ---------- Public site ---------- */
on('GET', '/public/settings', (c) => {
  const { notifyReview, notifyMessages, mailFrom, mailHost, analyticsConnected, requireTwoFactor, separateApprover, allowedBlocks, ...open } = c.db.settings
  return open
})
on('GET', '/public/taxonomies', (c) => c.db.terms)
on('GET', '/public/branches', (c) => branches(c).filter((b) => b.visible))
on('GET', '/public/media', (c) => c.db.media.filter((m) => c.q.ids?.split(',').includes(m.id)))
on('GET', '/public/content/:type', listPublic)
on('GET', '/public/content/:type/:slug', (c) => {
  const slug = decodeURIComponent(c.p[1])
  if (c.q.preview) {
    const it = c.db.content.find((x) => x.type === c.p[0] && x.id === slug) ?? missing()
    need(c, it.type, 'view', it)
    return toPublic(it, it.fields)
  }
  const live = (s: string) => c.db.content.find((x) => x.type === c.p[0] && isPublic(x) && x.live!.slug === s)
  // A former slug still finds the item; the page then corrects its own address.
  const moved = c.db.redirects.find((r) => r.from === `/${c.p[0]}/${slug}`)?.to
  const it = live(slug) ?? (moved?.startsWith(`/${c.p[0]}/`) ? live(moved.slice(c.p[0].length + 2)) : undefined) ?? missing()
  return toPublic(it)
})
on('GET', '/public/redirects', (c) => {
  const r = c.db.redirects.find((x) => x.from === c.q.from) ?? missing()
  return { to: r.to, permanent: r.permanent }
})
on('GET', '/public/search', (c) => {
  const t = fold(c.q.search ?? '').trim()
  if (t.length < 2) return { totalCount: 0, results: [] }
  const rows = c.db.content.filter((it) => isPublic(it) && !it.live!.noindex && (c.q.lang === 'en' ? !!it.live!.en?.title && englishText(it.live!).includes(t) : textOf(it.live!).includes(t))).map((it) => toPublic(it))
  rows.sort((a, b) => Number(fold(b.fields.title).includes(t)) - Number(fold(a.fields.title).includes(t)))
  return page(rows, { limit: '50' })
})
on('POST', '/public/messages', (c) => {
  const e: Record<string, string> = {}
  if (!c.body.name?.trim()) e.name = 'اكتب اسمك.'
  if (!c.body.subject?.trim()) e.subject = 'اكتب موضوع الرسالة.'
  if (!c.body.body?.trim()) e.body = 'اكتب نص الرسالة.'
  if (!c.body.phone?.trim() && !c.body.email?.trim()) e.phone = 'اكتب هاتفك أو بريدك حتى نتمكن من الرد.'
  if (Object.keys(e).length) bad(e)
  const seq = Math.max(0, ...c.db.messages.map((m) => Number(m.ref.split('-')[2]))) + 1
  const m: Message = {
    ...c.body,
    id: `msg-${uid()}`,
    ref: `JW-${dayKey(now()).slice(0, 4)}-${String(seq).padStart(4, '0')}`,
    status: 'new',
    createdAt: now(),
    departmentId: 'dep-tech',
    assigneeId: '',
    thread: [],
  }
  c.db.messages.unshift(m)
  return { ref: m.ref }
})
on('POST', '/public/messages/track', (c) => {
  const norm = (v: string) => v.trim().toLowerCase()
  const m = c.db.messages.find((x) => norm(x.ref) === norm(c.body.ref ?? ''))
  const contact = norm(c.body.contact ?? '')
  if (!m || !contact || ![m.phone, m.email].map(norm).includes(contact))
    throw new ApiError(404, 'لم نجد رسالة بهذا الرقم وبيانات التواصل. تأكد من كتابتهما كما أدخلتهما.')
  return {
    ref: m.ref,
    status: m.status,
    createdAt: m.createdAt,
    subject: m.subject,
    replies: m.thread.filter((t) => !t.internal).map(({ at, text }) => ({ at, text })),
  }
})

export const mockTransport: Transport = async (method, path, body, query?: Query) => {
  await new Promise((r) => setTimeout(r, method === 'GET' ? 120 : 220))
  const route = routes.find(([m, re]) => m === method && re.test(path))
  if (!route) throw new ApiError(404, 'هذا الطلب غير معرّف في الوضع التجريبي.')
  const db = load()
  const changed = tick(db)
  const q = Object.fromEntries(
    Object.entries(query ?? {})
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => [k, String(v)]),
  )
  const c: Ctx = {
    db,
    p: path.match(route[1])!.slice(1),
    q,
    body: body instanceof FormData ? body : structuredClone(body),
    session: sessionOf(db),
  }
  const out = await route[2](c)
  if (method !== 'GET' || changed) store(db)
  return structuredClone(out)
}
