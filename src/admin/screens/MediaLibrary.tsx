import { useState, type MouseEvent } from 'react'
import { api } from '../../cms/api'
import { isEnglish } from '../../cms/english'
import { fullSize } from '../../cms/Blocks'
import { fmtDate, fmtNumber, fmtSize, thumbnail } from '../../cms/format'
import { setQuery, toApiError, useQuery, useRoute } from '../../cms/hooks'
import type { Media } from '../../cms/types'
import { useAdmin } from '../ctx'
import { MediaGrid, UploadBtn, useUpload } from '../Media'
import { AreaField, Badge, Btn, Dialog, Empty, Failed, FilterSelect, Head, Pager, SearchField, Skeleton, TextField } from '../ui'

function Details({ m, folders, onClose, onDone }: { m: Media; folders: string[]; onClose: () => void; onDone: () => void }) {
  const { can, ask, toast, nameOf, english } = useAdmin()
  const [v, setV] = useState(m)
  const [tried, setTried] = useState(false)
  const noAlt = english && v.kind === 'image' && !!v.alt.trim() && !isEnglish(v.altEn)
  const noCredit = english && !!v.credit.trim() && !isEnglish(v.creditEn)
  const [busy, setBusy] = useState(false)
  const usage = useQuery(() => api.media.usage(m.id), m.id)
  const mayEdit = can('media', 'edit')
  const live = usage.data?.some((u) => u.live)
  const save = async () => {
    setTried(true)
    if (noAlt || noCredit) return
    setBusy(true)
    try {
      await api.media.update(m.id, { name: v.name, alt: v.alt, credit: v.credit, ...(english ? { altEn: v.altEn ?? '', creditEn: v.creditEn ?? '' } : {}), folder: v.folder.trim() || 'صور عامة', focal: v.focal })
      toast('حُفظت بيانات الملف')
      onDone()
      onClose()
    } catch (e) {
      toast(toApiError(e).message, 'bad')
      setBusy(false)
    }
  }
  const remove = async () => {
    const n = usage.data?.length ?? 0
    if (!(await ask({ title: 'حذف الملف نهائيًا؟', body: n ? `الملف مستخدم في ${fmtNumber(n)} مسودة وسيختفي منها.` : 'لا يمكن استرجاع الملف بعد حذفه.', confirm: 'احذف نهائيًا', danger: true }))) return
    try {
      await api.media.remove(m.id)
      toast('حُذف الملف')
      onDone()
      onClose()
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    }
  }
  const focus = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (!e.clientX) return
    setV({ ...v, focal: { x: Math.round(((e.clientX - r.left) / r.width) * 100), y: Math.round(((e.clientY - r.top) / r.height) * 100) } })
  }
  const nudge = (dx: number, dy: number) => setV({ ...v, focal: { x: Math.min(100, Math.max(0, v.focal.x + dx)), y: Math.min(100, Math.max(0, v.focal.y + dy)) } })
  return (
    <Dialog
      title="بيانات الملف"
      size="wide"
      onClose={onClose}
      foot={
        <>
          {mayEdit ? (
            <Btn tone="main" busy={busy} onClick={save}>
              احفظ
            </Btn>
          ) : null}
          {can('media', 'delete') ? (
            <Btn tone="danger" disabled={!usage.data || live} onClick={remove}>
              حذف نهائي
            </Btn>
          ) : null}
          {live ? <span className="a-soft">لا يُحذف لأنه مستخدم في محتوى منشور.</span> : null}
        </>
      }
    >
      <div className="a-mediaedit">
        <div>
          {v.kind === 'image' ? (
            <>
              <button
                type="button"
                className="a-focal"
                disabled={!mayEdit}
                onClick={focus}
                onKeyDown={(e) => {
                  const step: Record<string, [number, number]> = { ArrowUp: [0, -5], ArrowDown: [0, 5], ArrowLeft: [-5, 0], ArrowRight: [5, 0] }
                  if (!step[e.key]) return
                  e.preventDefault()
                  nudge(...step[e.key])
                }}
                aria-label={`نقطة التركيز، أفقيًا ${v.focal.x}% وعموديًا ${v.focal.y}%. استخدم الأسهم لتحريكها.`}
              >
                <img src={thumbnail(v, 1200)} onError={fullSize(v)} alt={v.alt} width={v.width || undefined} height={v.height || undefined} />
                <span style={{ left: `${v.focal.x}%`, top: `${v.focal.y}%` }} />
              </button>
              <p className="a-field-hint">اضغط على أهم جزء في الصورة حتى يبقى ظاهرًا عند القص. الأصل لا يتغيّر.</p>
              <div className="a-crops">
                {(['16 / 9', '1 / 1', '4 / 5'] as const).map((r) => (
                  <img key={r} src={thumbnail(v, 480)} onError={fullSize(v)} alt="" style={{ aspectRatio: r, objectPosition: `${v.focal.x}% ${v.focal.y}%` }} />
                ))}
              </div>
            </>
          ) : (
            <p className="a-soft">{v.url ? 'لا توجد معاينة لهذا النوع.' : 'لا يُحفظ محتوى الملفات الكبيرة في الوضع التجريبي.'}</p>
          )}
        </div>
        <fieldset disabled={!mayEdit} className="a-plain">
          {v.kind === 'image' ? <AreaField label="النص البديل" hint="صف ما يظهر في الصورة لمن لا يراها." value={v.alt} onChange={(alt) => setV({ ...v, alt })} /> : null}
          {english && v.kind === 'image' ? (
            <AreaField label="النص البديل بالإنجليزية" dir="ltr" lang="en" value={v.altEn ?? ''} onChange={(altEn) => setV({ ...v, altEn })} error={tried && noAlt ? 'اكتب وصف الصورة بالإنجليزية.' : undefined} />
          ) : null}
          <TextField label="اسم الملف" value={v.name} onChange={(name) => setV({ ...v, name })} />
          <TextField label="المصدر أو المصوّر" value={v.credit} onChange={(credit) => setV({ ...v, credit })} />
          {english ? <TextField label="المصدر أو المصوّر بالإنجليزية" dir="ltr" lang="en" value={v.creditEn ?? ''} onChange={(creditEn) => setV({ ...v, creditEn })} error={tried && noCredit ? 'اكتب المصدر بالإنجليزية.' : undefined} /> : null}
          <TextField label="المجلد" list="folders" value={v.folder} onChange={(folder) => setV({ ...v, folder })} hint="اكتب اسمًا جديدًا لإنشاء مجلد." />
          <datalist id="folders">
            {folders.map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
          <p className="a-soft">
            {[m.width ? `${fmtNumber(m.width)}×${fmtNumber(m.height)}` : '', fmtSize(m.size), `رفعه ${nameOf(m.createdBy)} ${fmtDate(m.createdAt)}`].filter(Boolean).join('، ')}
          </p>
          <div className="a-usage">
            <h3>أين يُستخدم؟</h3>
            {!usage.data ? (
              <p className="a-soft">جارٍ التحقق…</p>
            ) : usage.data.length ? (
              <ul>
                {usage.data.map((u, i) => (
                  <li key={i}>
                    {/* No address: the item is one this person may not open. */}
                    {u.href ? <a href={`#${u.href}`}>{u.label}</a> : u.label} {u.live ? <Badge tone="ok">منشور</Badge> : <Badge>مسودة</Badge>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="a-soft">غير مستخدم في أي محتوى.</p>
            )}
          </div>
        </fieldset>
      </div>
    </Dialog>
  )
}

export function MediaLibrary() {
  const { can } = useAdmin()
  const { query } = useRoute()
  const g = (k: string) => query.get(k) ?? ''
  const offset = Number(g('offset')) || 0
  const f = { search: g('q'), kind: g('kind'), folder: g('folder'), missingAlt: g('alt') }
  const set = (c: Record<string, string>) => setQuery({ offset: '', ...c })
  const { data, error, reload } = useQuery(async () => {
    const [page, folders] = await Promise.all([api.media.list({ ...f, offset, limit: 24 }), api.media.folders()])
    return { ...page, folders }
  }, JSON.stringify([f, offset]))
  const [open, setOpen] = useState<Media>()
  const [drag, setDrag] = useState(false)
  const up = useUpload(f.folder, () => void reload())
  const mayAdd = can('media', 'create')
  return (
    <>
      <Head title="مكتبة الوسائط">{mayAdd ? <UploadBtn tone="main" folder={f.folder} onDone={() => void reload()} /> : null}</Head>
      <div className="a-toolbar">
        <SearchField label="ابحث بالاسم أو الوصف" value={f.search} onChange={(q) => set({ q })} />
        <FilterSelect
          label="النوع"
          all="كل الأنواع"
          value={f.kind}
          onChange={(kind) => set({ kind })}
          options={[
            ['image', 'صور'],
            ['document', 'ملفات'],
          ]}
        />
        <FilterSelect label="المجلد" all="كل المجلدات" value={f.folder} onChange={(folder) => set({ folder })} options={(data?.folders ?? []).map((x) => [x, x])} />
        <FilterSelect label="النص البديل" all="مع نص بديل وبدونه" value={f.missingAlt} onChange={(alt) => set({ alt })} options={[['1', 'صور بلا نص بديل']]} />
      </div>
      <div
        className={`a-drop${drag ? ' is-over' : ''}`}
        onDragOver={(e) => {
          if (!mayAdd) return
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          if (!mayAdd) return
          e.preventDefault()
          setDrag(false)
          if (e.dataTransfer.files.length) void up.send(e.dataTransfer.files)
        }}
      >
        {error ? (
          <Failed error={error} retry={reload} />
        ) : !data ? (
          <Skeleton />
        ) : data.results.length ? (
          <MediaGrid items={data.results} selected={[]} onPick={setOpen} />
        ) : (
          <Empty title="لا توجد ملفات هنا">
            <p>{mayAdd ? 'اسحب الملفات إلى هنا أو استخدم زر الرفع.' : 'غيّر شروط البحث.'}</p>
          </Empty>
        )}
      </div>
      {data ? <Pager total={data.totalCount} offset={offset} limit={24} onChange={(o) => setQuery({ offset: o ? String(o) : '' })} /> : null}
      {open ? <Details m={open} folders={data?.folders ?? []} onClose={() => setOpen(undefined)} onDone={() => void reload()} /> : null}
    </>
  )
}
