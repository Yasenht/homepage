import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Eye, Lock, MoreHorizontal } from 'lucide-react'
import { api } from '../../cms/api'
import { missingEnglish, ROW_KEYS } from '../../cms/english'
import { fmtAgo, fmtDateTime, fmtNumber, plural, slugify, uid } from '../../cms/format'
import { go, toApiError, useQuery } from '../../cms/hooks'
import type { ApiError } from '../../cms/http'
import { BLOCK_TYPES, DOC_KIND, TYPE } from '../../cms/labels'
import type { ContentAction, ContentItem, ContentType, DocumentKind, Fields, Version } from '../../cms/types'
import { useAct } from '../actions'
import { Assign } from '../Assign'
import { BlockEditor } from '../BlockEditor'
import { EnglishForm } from '../English'
import { useAdmin } from '../ctx'
import { Diff } from '../Diff'
import { available, menuItems } from '../itemMenu'
import { MediaField } from '../Media'
import { Preview } from '../Preview'
import { ProjectForm } from '../ProjectForm'
import { AreaField, Btn, Dialog, Failed, LinkBtn, MoreMenu, Panel, SelectField, Skeleton, StatusBadge, Tabs, TextField, Toggle, WhenField } from '../ui'

type Tab = 'body' | 'project' | 'en' | 'seo' | 'history'
type SaveState = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict'

const SAID: Partial<Record<string, string>> = {
  submit: 'أرسله إلى المراجعة',
  withdraw: 'سحبه من المراجعة',
  return: 'أعاده للتعديل',
  publish: 'نشره',
  schedule: 'جدول نشره',
  unschedule: 'ألغى الجدولة',
  unpublish: 'ألغى نشره',
  archive: 'أرشفه',
  trash: 'حذفه',
  restore: 'استرجعه',
  assign: 'عدّل الإسناد',
}

function Versions({ item, fields, canRestore, onRestored, before }: { item: ContentItem; fields: Fields; canRestore: boolean; onRestored: (it: ContentItem) => void; before: () => Promise<ContentItem | null> }) {
  const { nameOf, termName, ask, toast } = useAdmin()
  const { data, error, reload } = useQuery(() => api.content.versions(item.type, item.id), `${item.id}/${item.status}/${item.history.length}`)
  const [open, setOpen] = useState<Version>()
  const restore = async (v: Version) => {
    if (!(await ask({ title: `استرجاع النسخة ${fmtNumber(v.n)}؟`, body: 'سيحل محتواها محل المسودة الحالية. ما يراه الزوار لا يتغيّر حتى تنشر.', confirm: 'استرجع' }))) return
    try {
      const now = await before()
      if (!now) return
      onRestored(await api.content.restoreVersion(item.type, item.id, v.n, now.version))
      setOpen(undefined)
      toast('استُرجعت النسخة كمسودة')
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    }
  }
  return (
    <>
      <Panel title="ما جرى على العنصر">
        {item.history.length ? (
          <ol className="a-timeline">
            {[...item.history]
              .reverse()
              .filter((h) => SAID[h.action])
              .map((h) => (
                <li key={h.id}>
                  <strong>
                    {nameOf(h.by)} {SAID[h.action]}
                  </strong>
                  <small>{fmtDateTime(h.at)}</small>
                  {h.text ? <p>{h.text}</p> : null}
                </li>
              ))}
          </ol>
        ) : (
          <p className="a-soft">لم يُرسل هذا العنصر إلى المراجعة بعد.</p>
        )}
      </Panel>
      <Panel title="النسخ المحفوظة" flush>
        {error ? (
          <Failed error={error} retry={reload} />
        ) : !data ? (
          <Skeleton rows={3} />
        ) : (
          <ul className="a-rows">
            {data.map((v) => (
              <li key={v.n}>
                <div>
                  <strong>
                    النسخة {fmtNumber(v.n)}: {v.note}
                  </strong>
                  <small>
                    {nameOf(v.by)}، {fmtDateTime(v.at)}
                  </small>
                </div>
                <Btn small onClick={() => setOpen(v)}>
                  قارن
                </Btn>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {open ? (
        <Dialog
          title={`مقارنة النسخة ${fmtNumber(open.n)} بالحالية`}
          size="wide"
          onClose={() => setOpen(undefined)}
          foot={
            canRestore ? (
              <Btn tone="main" onClick={() => restore(open)}>
                استرجع هذه النسخة
              </Btn>
            ) : undefined
          }
        >
          <Diff before={open.fields} after={fields} term={termName} beforeLabel={`النسخة ${fmtNumber(open.n)}`} afterLabel="الحالية" />
        </Dialog>
      ) : null}
    </>
  )
}

export function Editor({ type, id }: { type: ContentType; id: string }) {
  const { data, error, reload } = useQuery(() => api.content.get(type, id), id)
  if (error) return <Failed error={error} retry={reload} />
  if (!data) return <Skeleton rows={8} />
  return <Form key={`${id}/${data.item.version}`} first={data.item} lockedBy={data.lockedBy} reload={reload} />
}

function Form({ first, lockedBy: lock0, reload }: { first: ContentItem; lockedBy: string; reload: () => void }) {
  const { can, nameOf, terms, termName, toast, ask, people, english } = useAdmin()
  const act = useAct()
  const { type, id } = first
  const [item, setItem] = useState(first)
  const [f, setF] = useState(first.fields)
  const [state, setState] = useState<SaveState>('saved')
  const [err, setErr] = useState<ApiError>()
  const [tab, setTab] = useState<Tab>(type === 'projects' ? 'project' : 'body')
  const [preview, setPreview] = useState(false)
  const [assign, setAssign] = useState(false)
  const [lockedBy, setLockedBy] = useState(lock0)
  const [busy, setBusy] = useState('')
  const settings = useQuery(api.settings.get, 'settings')
  /** The status changed under the writer: what the server said, and the text it did not take. */
  const [moved, setMoved] = useState<{ message: string; fields?: Fields }>()
  const [bodyKey, setBodyKey] = useState(0)

  // Refs mirror what the save queue needs, so a save always sends the latest text and version.
  const latest = useRef(f)
  const newest = useRef(first)
  const version = useRef(first.version)
  const dirty = useRef(false)
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const blocked = useRef(false)

  const gone = item.status === 'trashed' || item.status === 'archived'
  const mayEdit = can(type, 'edit', item)
  const waiting = item.status === 'in_review' && !can(type, 'review', item)
  const readOnly = !mayEdit || gone || waiting || item.status === 'scheduled' || !!lockedBy || state === 'conflict'

  /** Takes over an item the server changed (restored version, workflow step). */
  const adopt = useCallback((it: ContentItem) => {
    newest.current = it
    version.current = it.version
    latest.current = it.fields
    dirty.current = false
    setItem(it)
    setF(it.fields)
    setErr(undefined)
    setState('saved')
  }, [])
  /** Loads the item again after a refusal caused by its status. Returns the text it replaced, or null when the server could not be reached. */
  const refresh = useCallback(async () => {
    const out = await api.content.get(type, id).catch(() => null)
    if (!out) return null
    const mine = latest.current
    adopt(out.item)
    setLockedBy(out.lockedBy)
    setBodyKey((k) => k + 1)
    return mine
  }, [type, id, adopt])

  const flush = useCallback(
    (manual = false) => {
      const next = queue.current.then(async () => {
        if (blocked.current) return null
        // Not the last saved one: publishing and the other actions change the version too.
        if (!dirty.current && !manual) return newest.current
        const unsaved = dirty.current
        dirty.current = false
        setState('saving')
        try {
          const out = await api.content.save(type, id, latest.current, version.current, !manual)
          newest.current = out
          version.current = out.version
          setItem(out)
          setErr((e) => (e?.status === 422 ? e : undefined))
          setState(dirty.current ? 'dirty' : 'saved')
          return out
        } catch (e) {
          const x = toApiError(e)
          dirty.current = true
          if (x.code === 'status_conflict') {
            const mine = await refresh()
            if (mine) {
              setMoved({ message: x.message, fields: unsaved ? mine : undefined })
              return null
            }
          }
          setErr(x)
          if (x.status === 409 && x.code !== 'status_conflict') {
            blocked.current = true
            setState('conflict')
          } else setState('error')
          return null
        }
      })
      queue.current = next
      return next
    },
    [type, id, refresh],
  )

  const change = (next: Fields) => {
    latest.current = next
    dirty.current = true
    setF(next)
    setState('dirty')
  }
  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => {
    if (err?.fields[k]) setErr(undefined)
    change({ ...latest.current, [k]: v })
  }

  useEffect(() => {
    if (state !== 'dirty') return
    const t = setTimeout(() => void flush(), 1500)
    return () => clearTimeout(t)
  }, [f, state, flush])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      void flush()
    }
  }, [flush])

  useEffect(() => {
    if (!mayEdit || gone) return
    const beat = () => api.content.lock(type, id).then((r) => setLockedBy(r.lockedBy), () => null)
    void beat()
    const t = setInterval(beat, 30_000)
    return () => {
      clearInterval(t)
      void api.content.unlock(type, id).catch(() => null)
    }
  }, [type, id, mayEdit, gone])

  const run = async (a: ContentAction) => {
    setBusy(a)
    const saved = await flush()
    if (saved) {
      const out = await act(saved, a, (e) => {
        if (e.code === 'status_conflict') void refresh()
        if (e.status === 422) {
          setErr(e)
          const keys = Object.keys(e.fields)
          if (e.fields.slug) setTab('seo')
          else if (keys.some((k) => !k.startsWith('en.'))) setTab('body')
          else if (keys.length) setTab(keys.every((k) => ROW_KEYS.includes(k)) ? 'project' : 'en')
          requestAnimationFrame(() => document.querySelector<HTMLElement>('main [aria-invalid="true"]')?.focus())
        }
      })
      if (out && a !== 'duplicate') adopt(out)
    } else toast('لم يُحفظ آخر تعديل، لذلك لم يُنفذ الإجراء.', 'bad')
    setBusy('')
  }
  const saveNow = async () => {
    if (await flush(true)) toast('حُفظت نسخة يمكنك الرجوع إليها')
  }
  const keepMine = async (fields = latest.current) => {
    try {
      const mine = structuredClone(fields)
      const copy = await api.content.create(type, { ...mine, title: `${mine.title} (نسختي)`, slug: `${mine.slug}-${uid().slice(0, 4)}` })
      dirty.current = false
      go(`/${type}/${copy.id}`)
      toast('حُفظ عملك في مسودة مستقلة')
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    }
  }
  const takeNew = async () => {
    if (!(await ask({ title: 'تحميل النسخة الأحدث؟', body: 'ستفقد تعديلاتك التي لم تُحفظ.', confirm: 'حمّل الأحدث', danger: true }))) return
    dirty.current = false
    reload()
  }

  useEffect(() => {
    document.title = `${f.title || 'بدون عنوان'} | لوحة إدارة الموقع`
  }, [f.title])

  const e = err?.fields ?? {}
  const missing = english ? missingEnglish(f) : {}
  const left = Object.keys(missing).length
  // Quiet until someone tries to send the item on; from then on each mark goes away as its text is written.
  const errorsEn = Object.keys(e).some((k) => k.startsWith('en.')) ? missing : {}
  const a = available(item, can)
  const allowed = settings.data?.allowedBlocks[type] ?? BLOCK_TYPES
  const cats = terms.filter((t) => t.kind === 'category' && (!t.scope || t.scope === type))
  const returned = item.status === 'changes_requested' ? item.history.findLast((h) => h.action === 'return') : undefined
  const saveText: Record<SaveState, string> = {
    saved: `محفوظ ${fmtAgo(item.updatedAt)}`,
    dirty: 'تعديلات لم تُحفظ بعد',
    saving: 'جارٍ الحفظ…',
    error: 'لم يُحفظ',
    conflict: 'توقف الحفظ',
  }
  const main: ContentAction | undefined = a.publish ? 'publish' : a.submit ? 'submit' : undefined
  const tabs: [Tab, string, number?][] = [
    ...(type === 'projects' ? ([['project', 'بيانات المشروع']] as [Tab, string][]) : []),
    ['body', 'المحتوى'],
    ...(f.en && english ? ([['en', 'الإنجليزية', left]] as [Tab, string, number][]) : []),
    ['seo', 'الرابط والبحث'],
    ['history', 'السجل والنسخ'],
  ]

  return (
    <div className="a-editor">
      <h1 className="sr-only">تحرير {TYPE[type].one}: {f.title || 'بدون عنوان'}</h1>
      <div className="a-editbar">
        <a className="a-iconbtn" href={`#/${type}`} aria-label={`العودة إلى ${TYPE[type].many}`} title={TYPE[type].many}>
          <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
        </a>
        <div className="a-editbar-info">
          <StatusBadge item={item} />
          <span className={`a-save is-${state}`} role="status">
            {readOnly && state === 'saved' ? 'للقراءة فقط' : saveText[state]}
          </span>
        </div>
        <div className="a-actions">
          <Btn
            icon={Eye}
            onClick={async () => {
              await flush()
              setPreview(true)
            }}
          >
            معاينة
          </Btn>
          {!readOnly ? <Btn onClick={saveNow}>احفظ نسخة</Btn> : null}
          {main ? (
            <Btn tone="main" busy={busy === main} disabled={!!lockedBy || state === 'conflict'} onClick={() => run(main)}>
              {main === 'publish' ? (item.status === 'in_review' ? 'اعتمد وانشر' : item.live ? 'انشر التعديل' : 'انشر') : 'أرسل إلى المراجعة'}
            </Btn>
          ) : null}
          {a.withdraw ? <Btn onClick={() => run('withdraw')}>اسحب للتعديل</Btn> : null}
          {a.unschedule ? <Btn onClick={() => run('unschedule')}>ألغِ الجدولة</Btn> : null}
          {a.restore ? (
            <Btn tone="main" onClick={() => run('restore')}>
              استرجع
            </Btn>
          ) : null}
          <MoreMenu label="إجراءات أخرى" icon={MoreHorizontal} items={menuItems(item, can, (x) => void run(x), () => setAssign(true), [...(main ? [main] : []), 'withdraw', 'unschedule', 'restore'])} />
        </div>
      </div>

      {state === 'conflict' ? (
        <div className="a-alert is-bad" role="alert">
          <div>
            <strong>توقف الحفظ حتى لا يضيع عمل أحد</strong>
            <p>{err?.message}</p>
          </div>
          <Btn small onClick={() => keepMine()}>
            احفظ عملي في مسودة مستقلة
          </Btn>
          <Btn small onClick={takeNew}>
            حمّل الأحدث
          </Btn>
        </div>
      ) : state === 'error' ? (
        <div className="a-alert is-bad" role="alert">
          <div>
            <strong>لم يُحفظ آخر تعديل</strong>
            <p>{[err?.message, ...Object.values(e)].filter(Boolean).join(' ')}</p>
          </div>
          <Btn small onClick={() => void flush()}>
            أعد المحاولة
          </Btn>
        </div>
      ) : null}
      {moved ? (
        <div className="a-alert is-warn" role="alert">
          <div>
            <strong>تغيّرت حالة العنصر أثناء عملك</strong>
            <p>
              {moved.message} {moved.fields ? 'تعديلاتك الأخيرة لم تُحفظ فيه.' : ''}
            </p>
          </div>
          {moved.fields && can(type, 'create') ? (
            <Btn small onClick={() => keepMine(moved.fields)}>
              احفظ تعديلاتي في مسودة مستقلة
            </Btn>
          ) : null}
          <Btn small onClick={() => setMoved(undefined)}>
            إخفاء التنبيه
          </Btn>
        </div>
      ) : null}
      {lockedBy ? (
        <div className="a-alert" role="status">
          <Lock size={18} strokeWidth={1.75} aria-hidden="true" />
          <p>يعدّل {nameOf(lockedBy)} هذا العنصر الآن. ستتمكن من التعديل بعد أن ينتهي.</p>
        </div>
      ) : null}
      {returned ? (
        <div className="a-alert is-warn">
          <div>
            <strong>ملاحظات {nameOf(returned.by)}</strong>
            <p>{returned.text}</p>
          </div>
        </div>
      ) : null}
      {item.status === 'scheduled' ? (
        <div className="a-alert">
          <p>سيُنشر {fmtDateTime(item.scheduledAt)} بتوقيت طرابلس. ألغِ الجدولة إن أردت تعديله.</p>
        </div>
      ) : null}
      {waiting ? (
        <div className="a-alert">
          <p>هذا العنصر قيد المراجعة. اسحبه إن أردت تعديله.</p>
        </div>
      ) : null}
      {item.live && !readOnly && item.status !== 'published' ? (
        <div className="a-alert">
          <p>يرى الزوار النسخة المنشورة، ولن تظهر تعديلاتك قبل اعتمادها.</p>
        </div>
      ) : null}

      <Tabs label="أقسام المحرر" value={tab} onChange={setTab} tabs={tabs} />

      {tab === 'history' ? (
        <Versions
          item={item}
          fields={f}
          canRestore={!readOnly}
          before={() => flush()}
          onRestored={(it) => {
            adopt(it)
            setBodyKey((k) => k + 1)
          }}
        />
      ) : (
        <fieldset disabled={readOnly} className="a-editgrid">
          <div>
            {tab === 'body' ? (
              <>
                <Panel>
                  <TextField label="العنوان" className="a-title" value={f.title} onChange={(v) => set('title', v)} error={e.title} />
                  <TextField label="عنوان فرعي" value={f.subtitle} onChange={(v) => set('subtitle', v)} />
                  <AreaField label="الملخص" value={f.summary} onChange={(v) => set('summary', v)} error={e.summary} hint={`يظهر في القوائم ونتائج البحث. ${fmtNumber(f.summary.length)} حرفًا، والأنسب أقل من 200.`} />
                </Panel>
                {f.document ? (
                  <Panel title="بيانات الوثيقة">
                    <div className="a-grid">
                      <SelectField label="النوع" value={f.document.kind} onChange={(v) => set('document', { ...f.document!, kind: v as DocumentKind })} options={Object.entries(DOC_KIND)} />
                      <TextField label="الرقم" value={f.document.number} onChange={(v) => set('document', { ...f.document!, number: v })} />
                      <TextField type="date" label="تاريخ الإصدار" value={f.document.issuedAt} onChange={(v) => set('document', { ...f.document!, issuedAt: v })} />
                      {f.document.kind === 'tender' ? <TextField type="date" label="آخر موعد للتقديم" value={f.document.deadline} onChange={(v) => set('document', { ...f.document!, deadline: v })} /> : null}
                    </div>
                    <MediaField kind="document" label="الملف المعتمد" value={f.document.fileId} error={e.fileId} disabled={readOnly} onChange={(v) => set('document', { ...f.document!, fileId: v })} />
                  </Panel>
                ) : null}
                <BlockEditor key={bodyKey} blocks={f.blocks} onChange={(v) => set('blocks', v)} allowed={allowed} disabled={readOnly} />
              </>
            ) : null}
            {tab === 'project' && f.project ? (
              <>
                <Panel>
                  <TextField label="اسم المشروع" className="a-title" value={f.title} onChange={(v) => set('title', v)} error={e.title} />
                  <AreaField label="وصف مختصر" value={f.summary} onChange={(v) => set('summary', v)} error={e.summary} />
                </Panel>
                <ProjectForm p={f.project} set={(p) => set('project', p)} english={english && !!f.en} errors={errorsEn} />
              </>
            ) : null}
            {tab === 'en' && f.en ? (
              <>
                {left && !readOnly ? <p className="a-soft a-en-left">{plural(left, 'بقي نص واحد دون ترجمة', 'بقي نصان دون ترجمة', 'نصوص دون ترجمة', 'نصًا دون ترجمة')}. يمكنك حفظ المسودة الآن، ويلزم إكمالها قبل الإرسال إلى المراجعة أو النشر.</p> : null}
                <EnglishForm key={bodyKey} f={f} set={(v) => set('en', v)} allowed={allowed} disabled={readOnly} errors={errorsEn} />
              </>
            ) : null}
            {tab === 'seo' ? (
              <Panel>
                <TextField
                  label="رابط الصفحة"
                  dir="auto"
                  value={f.slug}
                  error={e.slug}
                  onChange={(v) => set('slug', v.replace(/\s+/g, '-'))}
                  onBlur={() => f.slug !== slugify(f.slug) && set('slug', slugify(f.slug))}
                  hint={item.live ? 'تغيير رابط صفحة منشورة ينشئ تحويلًا تلقائيًا من الرابط القديم.' : 'كلمات قصيرة تفصل بينها شرطة.'}
                />
                <Btn small disabled={!f.title} onClick={() => set('slug', slugify(f.title))}>
                  كوّنه من العنوان
                </Btn>
                <TextField label="العنوان في محركات البحث" value={f.seoTitle} placeholder={f.title} onChange={(v) => set('seoTitle', v)} hint={`${fmtNumber((f.seoTitle || f.title).length)} حرفًا، والأنسب أقل من 60.`} />
                <AreaField label="الوصف في محركات البحث" value={f.seoDescription} placeholder={f.summary} onChange={(v) => set('seoDescription', v)} hint={`${fmtNumber((f.seoDescription || f.summary).length)} حرفًا، والأنسب أقل من 160.`} />
                <div className="a-serp">
                  <span className="a-label">كما قد تظهر في نتائج البحث</span>
                  <strong>{f.seoTitle || f.title || 'بدون عنوان'}</strong>
                  <p>{f.seoDescription || f.summary}</p>
                </div>
                <Toggle label="إخفاء من البحث" hint="لا يظهر في بحث الموقع ولا في محركات البحث، ويفتحه من لديه الرابط." checked={f.noindex} onChange={(v) => set('noindex', v)} />
              </Panel>
            ) : null}
          </div>

          <aside>
            <Panel>
              <MediaField label="الصورة الرئيسية" value={f.coverId} error={e.coverId} disabled={readOnly} onChange={(v) => set('coverId', v)} />
              {type !== 'projects' && cats.length ? <SelectField label="التصنيف" empty="بدون تصنيف" value={f.categoryId} onChange={(v) => set('categoryId', v)} options={cats.map((t) => [t.id, t.name])} /> : null}
              <div className="a-field" role="group" aria-label="الوسوم">
                <span className="a-label">الوسوم</span>
                <div className="a-chips">
                  {terms
                    .filter((t) => t.kind === 'tag')
                    .map((t) => (
                      <label key={t.id}>
                        <input type="checkbox" checked={f.tags.includes(t.id)} onChange={(x) => set('tags', x.target.checked ? [...f.tags, t.id] : f.tags.filter((y) => y !== t.id))} />
                        <span>{t.name}</span>
                      </label>
                    ))}
                </div>
              </div>
            </Panel>
            {f.news ? (
              <Panel title="خيارات الخبر">
                <Toggle label="يظهر في الصفحة الرئيسية" hint="عندما يكون قسم الأخبار ظاهرًا في شاشة «الصفحة الرئيسية»." checked={f.news.onHome} onChange={(v) => set('news', { ...f.news!, onHome: v })} />
                <Toggle label="خبر عاجل" hint="يظهر في شريط أعلى المحتوى حتى الموعد الذي تحدده." checked={f.news.breaking} onChange={(v) => set('news', { ...f.news!, breaking: v })} />
                {f.news.breaking ? <WhenField label="ينتهي ظهور العاجل" value={f.news.breakingUntil} error={e.breakingUntil} onChange={(v) => set('news', { ...f.news!, breakingUntil: v })} /> : null}
                <TextField label="المصدر" value={f.news.source} onChange={(v) => set('news', { ...f.news!, source: v })} />
                <TextField label="رابط المصدر" type="url" dir="ltr" value={f.news.sourceUrl} onChange={(v) => set('news', { ...f.news!, sourceUrl: v })} />
              </Panel>
            ) : null}
            <Panel title="النشر">
              <TextField label="الكاتب الظاهر للزوار" value={f.author} onChange={(v) => set('author', v)} hint="اتركه فارغًا لإخفائه." />
              <TextField label="الجهة" value={f.organization} onChange={(v) => set('organization', v)} />
              <WhenField label="ينتهي ظهوره في" value={f.expiresAt} onChange={(v) => set('expiresAt', v)} />
              <dl className="a-meta">
                <dt>أنشأه</dt>
                <dd>{nameOf(item.ownerId)}</dd>
                <dt>الإدارة</dt>
                <dd>{termName(item.departmentId) || 'غير محددة'}</dd>
                <dt>مُسند إلى</dt>
                <dd>{item.assigneeIds.map((x) => people.find((p) => p.id === x)?.name).filter(Boolean).join('، ') || 'لا أحد'}</dd>
              </dl>
              {item.live && item.live.slug ? (
                <LinkBtn small href={`/pages/#/${type}/${encodeURIComponent(item.live.slug)}`} target="_blank" rel="noopener">
                  افتح النسخة المنشورة
                </LinkBtn>
              ) : null}
              {item.live?.en?.title.trim() ? (
                <LinkBtn small href={`/pages/#/en/${type}/${encodeURIComponent(item.live.slug)}`} target="_blank" rel="noopener">
                  افتح النسخة الإنجليزية
                </LinkBtn>
              ) : null}
            </Panel>
          </aside>
        </fieldset>
      )}
      {preview ? <Preview src={`/pages/#${tab === 'en' && f.en?.title.trim() ? '/en' : ''}/${type}/${id}?preview=1`} onClose={() => setPreview(false)} /> : null}
      {assign ? <Assign item={item} onClose={() => setAssign(false)} onDone={adopt} /> : null}
    </div>
  )
}
