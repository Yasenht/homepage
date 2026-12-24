import { useRef, useState, type DragEvent } from 'react'
import { FileText, ImagePlus, Upload, X } from 'lucide-react'
import { api } from '../cms/api'
import { plural, thumbnail } from '../cms/format'
import { toApiError, useQuery } from '../cms/hooks'
import { fullSize } from '../cms/Blocks'
import type { Media, MediaKind } from '../cms/types'
import { useAdmin } from './ctx'
import { Btn, Dialog, Empty, Failed, IconBtn, Pager, SearchField, Skeleton } from './ui'

const MAX = { image: 10, document: 25 }
const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf,.docx,.xlsx'
const OK_TYPE = /^(image\/(jpeg|png|webp)|application\/(pdf|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet)))$/

export function useUpload(folder: string, onDone: (m: Media[]) => void) {
  const { toast } = useAdmin()
  const [busy, setBusy] = useState('')
  const send = async (files: FileList | File[]) => {
    const list = Array.from(files)
    const done: Media[] = []
    for (const [i, f] of list.entries()) {
      setBusy(`جارٍ رفع ${i + 1} من ${list.length}`)
      const kind = f.type.startsWith('image/') ? 'image' : 'document'
      if (f.type.startsWith('video/')) {
        toast(`«${f.name}» فيديو، والفيديو لا يُرفع هنا. انشره على يوتيوب مثلًا، ثم أضف رابطه بمقطع «فيديو» في المحرر.`, 'bad')
        continue
      }
      if (!OK_TYPE.test(f.type)) {
        toast(`«${f.name}» من نوع غير مدعوم. استخدم JPG أو PNG أو WebP أو PDF أو Word أو Excel.`, 'bad')
        continue
      }
      if (f.size > MAX[kind] * 1024 * 1024) {
        toast(`«${f.name}» أكبر من ${MAX[kind]} ميجابايت.`, 'bad')
        continue
      }
      try {
        done.push(await api.media.upload(f, folder))
      } catch (e) {
        toast(`${f.name}: ${toApiError(e).message}`, 'bad')
      }
    }
    setBusy('')
    if (done.length) {
      toast(plural(done.length, 'رُفع ملف واحد', 'رُفع ملفان', 'ملفات رُفعت', 'ملفًا رُفع'))
      onDone(done)
    }
  }
  return { busy, send }
}

export function UploadBtn({ folder, onDone, tone = 'plain' }: { folder: string; onDone: (m: Media[]) => void; tone?: 'main' | 'plain' }) {
  const input = useRef<HTMLInputElement>(null)
  const { busy, send } = useUpload(folder, onDone)
  return (
    <>
      <Btn tone={tone} icon={Upload} busy={!!busy} onClick={() => input.current?.click()}>
        {busy || 'ارفع ملفات'}
      </Btn>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={ACCEPT}
        onChange={(e) => {
          if (e.target.files?.length) void send(e.target.files)
          e.target.value = ''
        }}
      />
    </>
  )
}

export function Thumb({ m }: { m?: Media }) {
  if (m?.kind === 'image' && m.url)
    return <img src={thumbnail(m, 480)} onError={fullSize(m)} alt="" loading="lazy" style={{ objectPosition: `${m.focal.x}% ${m.focal.y}%` }} />
  return (
    <span className="a-thumb-icon">
      <FileText size={26} strokeWidth={1.5} aria-hidden="true" />
    </span>
  )
}

export function MediaGrid({ items, selected, onPick, multi }: { items: Media[]; selected: string[]; onPick: (m: Media) => void; multi?: boolean }) {
  const { english } = useAdmin()
  return (
    <ul className="a-media">
      {items.map((m) => (
        <li key={m.id}>
          <button type="button" aria-pressed={multi ? selected.includes(m.id) : undefined} className={selected.includes(m.id) ? 'is-on' : ''} onClick={() => onPick(m)}>
            <Thumb m={m} />
            <span>{m.alt || m.name}</span>
            {m.kind === 'image' && !m.alt ? <small>بلا نص بديل</small> : english && m.kind === 'image' && !m.altEn ? <small>بلا نص بديل إنجليزي</small> : null}
          </button>
        </li>
      ))}
    </ul>
  )
}

export function MediaPicker({ kind, multi, initial = [], onClose, onChoose }: { kind?: MediaKind; multi?: boolean; initial?: string[]; onClose: () => void; onChoose: (ids: string[]) => void }) {
  const { can } = useAdmin()
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const [ids, setIds] = useState(initial)
  const q = useQuery(() => api.media.list({ search, kind, limit: 24, offset }), JSON.stringify([search, kind, offset]))
  const [drag, setDrag] = useState(false)
  const uploaded = (m: Media[]) => {
    const good = m.filter((x) => !kind || x.kind === kind).map((x) => x.id)
    setIds(multi ? [...ids, ...good] : good.slice(0, 1))
    void q.reload()
  }
  const up = useUpload('', uploaded)
  const drop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    if (e.dataTransfer.files.length) void up.send(e.dataTransfer.files)
  }
  return (
    <Dialog
      title={kind === 'document' ? 'اختر ملفًا' : multi ? 'اختر الصور' : 'اختر صورة'}
      size="wide"
      onClose={onClose}
      foot={
        <>
          <Btn
            tone="main"
            disabled={!ids.length && !multi}
            onClick={() => {
              onChoose(ids)
              onClose()
            }}
          >
            {multi ? `استخدم ${plural(ids.length, 'صورة واحدة', 'صورتين', 'صور', 'صورة')}` : 'استخدم المحدد'}
          </Btn>
          <Btn onClick={onClose}>إلغاء</Btn>
        </>
      }
    >
      <div className="a-toolbar">
        <SearchField label="ابحث في المكتبة" value={search} onChange={(v) => (setSearch(v), setOffset(0))} />
        {can('media', 'create') ? <UploadBtn folder="" onDone={uploaded} /> : null}
      </div>
      <div
        className={`a-drop${drag ? ' is-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={drop}
      >
        {q.error ? (
          <Failed error={q.error} retry={q.reload} />
        ) : !q.data ? (
          <Skeleton />
        ) : q.data.results.length ? (
          <MediaGrid
            multi={multi}
            items={q.data.results}
            selected={ids}
            onPick={(m) => setIds(multi ? (ids.includes(m.id) ? ids.filter((x) => x !== m.id) : [...ids, m.id]) : [m.id])}
          />
        ) : (
          <Empty title={search ? 'لا توجد نتائج' : 'لا توجد ملفات من هذا النوع'}>
            <p>{search ? 'جرّب كلمة أخرى.' : 'ارفع ملفًا أو اسحبه إلى هنا.'}</p>
          </Empty>
        )}
      </div>
      {q.data ? <Pager total={q.data.totalCount} limit={24} offset={offset} onChange={setOffset} /> : null}
    </Dialog>
  )
}

/** A field holding one media id. */
export function MediaField({ label, value, onChange, kind = 'image', error, hint, disabled }: { label: string; value: string; onChange: (id: string) => void; kind?: MediaKind; error?: string; hint?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const { data } = useQuery(() => api.public.media(value ? [value] : []), value)
  const m = data?.[0]
  return (
    <div className="a-field a-mediafield" role="group" aria-label={label}>
      <span className="a-label">{label}</span>
      {value ? (
        <div className="a-mediafield-on">
          <Thumb m={m} />
          <div>
            <p>{m ? m.alt || m.name : 'جارٍ التحميل…'}</p>
            <Btn small disabled={disabled} onClick={() => setOpen(true)}>
              استبدل
            </Btn>
          </div>
          <IconBtn icon={X} label={`إزالة ${label}`} disabled={disabled} onClick={() => onChange('')} />
        </div>
      ) : (
        <button type="button" className={`a-pick${error ? ' is-bad' : ''}`} disabled={disabled} onClick={() => setOpen(true)}>
          <ImagePlus size={20} strokeWidth={1.75} aria-hidden="true" />
          {kind === 'document' ? 'اختر ملفًا أو ارفعه' : 'اختر صورة أو ارفعها'}
        </button>
      )}
      {error ? <p className="a-field-error">{error}</p> : null}
      {hint ? <p className="a-field-hint">{hint}</p> : null}
      {open ? <MediaPicker kind={kind} initial={value ? [value] : []} onClose={() => setOpen(false)} onChoose={(ids) => onChange(ids[0] ?? '')} /> : null}
    </div>
  )
}

/** A field holding several media ids in order. */
export function GalleryField({ label, value, onChange, kind = 'image', disabled }: { label: string; value: string[]; onChange: (ids: string[]) => void; kind?: MediaKind; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const { data } = useQuery(() => api.public.media(value), value.join())
  return (
    <div className="a-field" role="group" aria-label={label}>
      <span className="a-label">{label}</span>
      {value.length ? (
        <ul className="a-strip">
          {value.map((id) => {
            const m = data?.find((x) => x.id === id)
            return (
              <li key={id}>
                <Thumb m={m} />
                {kind !== 'image' ? <span>{m?.name}</span> : null}
                <IconBtn icon={X} label={`إزالة ${m?.alt || m?.name || 'الملف'}`} disabled={disabled} onClick={() => onChange(value.filter((x) => x !== id))} />
              </li>
            )
          })}
        </ul>
      ) : null}
      <Btn icon={ImagePlus} disabled={disabled} onClick={() => setOpen(true)}>
        {value.length ? 'عدّل الاختيار' : kind === 'image' ? 'أضف صورًا' : 'أضف ملفات'}
      </Btn>
      {open ? <MediaPicker multi kind={kind} initial={value} onClose={() => setOpen(false)} onChoose={onChange} /> : null}
    </div>
  )
}
