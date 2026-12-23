import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Bold, Copy, Italic, Link2, Link2Off, Plus, Trash2, Underline } from 'lucide-react'
import { safeHref, uid } from '../cms/format'
import { BLOCK } from '../cms/labels'
import { cleanHtml } from '../cms/rich'
import type { Block, BlockData, BlockType, Place } from '../cms/types'
import { GalleryField, MediaField } from './Media'
import { AreaField, Btn, IconBtn, move, MoreMenu, NumberField, SelectField, TextField, Toggle } from './ui'

function blank(type: BlockType): Block {
  const make: Record<BlockType, () => BlockData> = {
    paragraph: () => ({ type: 'paragraph', html: '' }),
    heading: () => ({ type: 'heading', level: 2, text: '' }),
    list: () => ({ type: 'list', ordered: false, items: [''] }),
    quote: () => ({ type: 'quote', text: '', cite: '' }),
    table: () => ({ type: 'table', header: true, rows: [['', ''], ['', '']] }),
    image: () => ({ type: 'image', mediaId: '', caption: '' }),
    gallery: () => ({ type: 'gallery', mediaIds: [] }),
    video: () => ({ type: 'video', url: '', caption: '' }),
    file: () => ({ type: 'file', mediaId: '', label: '' }),
    button: () => ({ type: 'button', label: '', href: '' }),
    map: () => ({ type: 'map', places: [{ name: '', lat: null, lng: null }] }),
  }
  return { ...make[type](), id: uid() }
}

/** Uncontrolled on purpose: rewriting the DOM while someone types would move the caret. */
export function RichText({ html, onChange, label, disabled }: { html: string; onChange: (html: string) => void; label: string; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const range = useRef<Range | null>(null)
  const [link, setLink] = useState<string>()
  const [bad, setBad] = useState(false)
  const start = useRef(html)
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = cleanHtml(start.current)
  }, [])
  const emit = () => onChange(cleanHtml(ref.current?.innerHTML ?? ''))
  // execCommand is the only cross-browser way to format a contenteditable without an editor library.
  const run = (cmd: string, value?: string) => {
    ref.current?.focus()
    document.execCommand(cmd, false, value)
    emit()
  }
  const keep = (e: React.MouseEvent) => e.preventDefault()
  const applyLink = () => {
    const raw = link?.trim() ?? ''
    const href = safeHref(/^[\w-]+(\.[\w-]+)+/.test(raw) ? `https://${raw}` : raw)
    if (!href) return setBad(true)
    const sel = window.getSelection()
    if (range.current && sel) {
      sel.removeAllRanges()
      sel.addRange(range.current)
    }
    if (sel?.isCollapsed) run('insertHTML', `<a href="${href.replace(/"/g, '&quot;')}">${href.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</a>`)
    else run('createLink', href)
    setLink(undefined)
  }
  return (
    <div className="a-rich">
      {!disabled ? (
        <div className="a-rich-bar" role="toolbar" aria-label="تنسيق النص">
          <IconBtn icon={Bold} label="عريض" onMouseDown={keep} onClick={() => run('bold')} />
          <IconBtn icon={Italic} label="مائل" onMouseDown={keep} onClick={() => run('italic')} />
          <IconBtn icon={Underline} label="تحته خط" onMouseDown={keep} onClick={() => run('underline')} />
          <IconBtn
            icon={Link2}
            label="رابط"
            onMouseDown={keep}
            onClick={() => {
              const s = window.getSelection()
              range.current = s?.rangeCount && ref.current?.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null
              setBad(false)
              setLink('')
            }}
          />
          <IconBtn icon={Link2Off} label="إزالة الرابط" onMouseDown={keep} onClick={() => run('unlink')} />
        </div>
      ) : null}
      {link !== undefined ? (
        <div className="a-rich-link">
          <TextField
            label="عنوان الرابط"
            dir="ltr"
            autoFocus
            placeholder="https://"
            value={link}
            onChange={setLink}
            error={bad ? 'اكتب رابطًا يبدأ بـ https أو مسارًا يبدأ بـ /.' : undefined}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                applyLink()
              }
            }}
          />
          <Btn small tone="main" onClick={applyLink}>
            أضف الرابط
          </Btn>
          <Btn small onClick={() => setLink(undefined)}>
            إلغاء
          </Btn>
        </div>
      ) : null}
      <div
        ref={ref}
        className="a-rich-text"
        contentEditable={!disabled}
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        data-placeholder="اكتب هنا…"
        onInput={emit}
        onPaste={(e) => {
          e.preventDefault()
          document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
        }}
      />
    </div>
  )
}

export function PlaceFields({ value, onChange }: { value: Place; onChange: (p: Place) => void }) {
  const bad = (v: number | null, max: number) => (v !== null && Math.abs(v) > max ? `القيمة بين ‎-${max} و${max}.` : undefined)
  return (
    <div className="a-grid is-3">
      <TextField label="اسم الموقع" value={value.name} onChange={(name) => onChange({ ...value, name })} />
      <NumberField label="خط العرض" step="any" value={value.lat} error={bad(value.lat, 90)} onChange={(lat) => onChange({ ...value, lat })} hint="مثال: 32.8872" />
      <NumberField label="خط الطول" step="any" value={value.lng} error={bad(value.lng, 180)} onChange={(lng) => onChange({ ...value, lng })} hint="مثال: 13.1913" />
    </div>
  )
}

function Body({ b, set, disabled }: { b: Block; set: (b: Block) => void; disabled?: boolean }) {
  switch (b.type) {
    case 'paragraph':
      return <RichText label="نص الفقرة" disabled={disabled} html={b.html} onChange={(html) => set({ ...b, html })} />
    case 'heading':
      return (
        <div className="a-grid is-heading">
          <TextField label="نص العنوان" value={b.text} onChange={(text) => set({ ...b, text })} />
          <SelectField
            label="المستوى"
            value={String(b.level)}
            onChange={(v) => set({ ...b, level: v === '3' ? 3 : 2 })}
            options={[
              ['2', 'رئيسي'],
              ['3', 'فرعي'],
            ]}
          />
        </div>
      )
    case 'list':
      return (
        <>
          <AreaField label="العناصر، كل عنصر في سطر" rows={Math.max(3, b.items.length)} value={b.items.join('\n')} onChange={(v) => set({ ...b, items: v.split('\n') })} />
          <Toggle label="قائمة مرقّمة" checked={b.ordered} onChange={(ordered) => set({ ...b, ordered })} />
        </>
      )
    case 'quote':
      return (
        <>
          <AreaField label="نص الاقتباس" value={b.text} onChange={(text) => set({ ...b, text })} />
          <TextField label="صاحب القول" value={b.cite} onChange={(cite) => set({ ...b, cite })} />
        </>
      )
    case 'table': {
      const cols = b.rows[0]?.length ?? 1
      return (
        <>
          <div className="a-tablewrap">
            <table className="a-gridedit">
              <tbody>
                {b.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((c, j) => (
                      <td key={j}>
                        <input
                          aria-label={`صف ${i + 1}، عمود ${j + 1}`}
                          className={b.header && i === 0 ? 'is-head' : ''}
                          value={c}
                          onChange={(e) => set({ ...b, rows: b.rows.map((x, k) => (k === i ? x.map((y, l) => (l === j ? e.target.value : y)) : x)) })}
                        />
                      </td>
                    ))}
                    <td>
                      <IconBtn icon={Trash2} label={`حذف الصف ${i + 1}`} disabled={b.rows.length < 2} onClick={() => set({ ...b, rows: b.rows.filter((_, k) => k !== i) })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="a-actions">
            <Btn small icon={Plus} onClick={() => set({ ...b, rows: [...b.rows, new Array<string>(cols).fill('')] })}>
              صف
            </Btn>
            <Btn small icon={Plus} onClick={() => set({ ...b, rows: b.rows.map((r) => [...r, '']) })}>
              عمود
            </Btn>
            <Btn small disabled={cols < 2} onClick={() => set({ ...b, rows: b.rows.map((r) => r.slice(0, -1)) })}>
              احذف آخر عمود
            </Btn>
          </div>
          <Toggle label="الصف الأول عناوين الأعمدة" checked={b.header} onChange={(header) => set({ ...b, header })} />
        </>
      )
    }
    case 'image':
      return (
        <>
          <MediaField label="الصورة" value={b.mediaId} onChange={(mediaId) => set({ ...b, mediaId })} />
          <TextField label="تعليق تحت الصورة" value={b.caption} onChange={(caption) => set({ ...b, caption })} />
        </>
      )
    case 'gallery':
      return <GalleryField label="صور المعرض" value={b.mediaIds} onChange={(mediaIds) => set({ ...b, mediaIds })} />
    case 'video':
      return (
        <>
          <TextField
            label="رابط الفيديو"
            dir="ltr"
            type="url"
            placeholder="https://"
            hint="يوتيوب وفيميو يعملان داخل الصفحة، وغيرهما يفتح في موقعه."
            error={b.url && !/^https:\/\//.test(b.url) ? 'يجب أن يبدأ الرابط بـ https://' : undefined}
            value={b.url}
            onChange={(url) => set({ ...b, url })}
          />
          <TextField label="وصف الفيديو" value={b.caption} onChange={(caption) => set({ ...b, caption })} />
        </>
      )
    case 'file':
      return (
        <>
          <MediaField kind="document" label="الملف" value={b.mediaId} onChange={(mediaId) => set({ ...b, mediaId })} />
          <TextField label="الاسم الظاهر للزائر" value={b.label} onChange={(label) => set({ ...b, label })} />
        </>
      )
    case 'button':
      return (
        <div className="a-grid">
          <TextField label="نص الزر" value={b.label} onChange={(label) => set({ ...b, label })} />
          <TextField
            label="الرابط"
            dir="ltr"
            placeholder="https:// أو /path"
            error={b.href && !safeHref(b.href) ? 'يبدأ الرابط بـ https أو / أو mailto أو tel.' : undefined}
            value={b.href}
            onChange={(href) => set({ ...b, href })}
          />
        </div>
      )
    case 'map':
      return (
        <>
          {b.places.map((p, i) => (
            <div key={i} className="a-place">
              <PlaceFields value={p} onChange={(x) => set({ ...b, places: b.places.map((y, k) => (k === i ? x : y)) })} />
              <IconBtn icon={Trash2} label={`حذف الموقع ${i + 1}`} disabled={b.places.length < 2} onClick={() => set({ ...b, places: b.places.filter((_, k) => k !== i) })} />
            </div>
          ))}
          <Btn small icon={Plus} onClick={() => set({ ...b, places: [...b.places, { name: '', lat: null, lng: null }] })}>
            موقع آخر
          </Btn>
        </>
      )
  }
}

export function BlockEditor({ blocks, onChange, allowed, disabled }: { blocks: Block[]; onChange: (b: Block[]) => void; allowed: BlockType[]; disabled?: boolean }) {
  const [gone, setGone] = useState<{ b: Block; at: number }>()
  const fresh = useRef('')
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!fresh.current) return
    root.current?.querySelector<HTMLElement>(`[data-block="${fresh.current}"] :is(.a-rich-text, input, textarea, .a-pick)`)?.focus()
    fresh.current = ''
  }, [blocks])
  const insert = (at: number, b: Block) => {
    fresh.current = b.id
    setGone(undefined)
    onChange([...blocks.slice(0, at), b, ...blocks.slice(at)])
  }
  const undo = (at: number) =>
    gone?.at === at ? (
      <p className="a-undo" role="status">
        حُذف مقطع «{BLOCK[gone.b.type]}».
        <Btn small tone="quiet" onClick={() => insert(gone.at, gone.b)}>
          تراجع
        </Btn>
      </p>
    ) : null
  return (
    <div className="a-blocks" ref={root}>
      {blocks.map((b, i) => (
        <div key={b.id}>
          {undo(i)}
          <section className="a-block" data-block={b.id} aria-label={`${BLOCK[b.type]}، المقطع ${i + 1}`}>
            <header>
              <span>{BLOCK[b.type]}</span>
              {!disabled ? (
                <div>
                  <IconBtn icon={ArrowUp} label="نقل إلى أعلى" disabled={i === 0} onClick={() => onChange(move(blocks, i, i - 1))} />
                  <IconBtn icon={ArrowDown} label="نقل إلى أسفل" disabled={i === blocks.length - 1} onClick={() => onChange(move(blocks, i, i + 1))} />
                  <IconBtn icon={Copy} label="تكرار المقطع" onClick={() => insert(i + 1, { ...structuredClone(b), id: uid() })} />
                  <MoreMenu label="إضافة مقطع بعد هذا" icon={Plus} items={allowed.map((t) => ({ label: BLOCK[t], onClick: () => insert(i + 1, blank(t)) }))} />
                  <IconBtn
                    icon={Trash2}
                    label="حذف المقطع"
                    onClick={() => {
                      setGone({ b, at: i })
                      onChange(blocks.filter((x) => x.id !== b.id))
                    }}
                  />
                </div>
              ) : null}
            </header>
            <div className="a-block-body">
              <Body b={b} disabled={disabled} set={(x) => onChange(blocks.map((y) => (y.id === b.id ? x : y)))} />
            </div>
          </section>
        </div>
      ))}
      {undo(blocks.length)}
      {!disabled ? (
        <div className="a-add">
          <p>{blocks.length ? 'أضف مقطعًا' : 'ابدأ بإضافة أول مقطع'}</p>
          <div>
            {allowed.map((t) => (
              <Btn key={t} small icon={Plus} onClick={() => insert(blocks.length, blank(t))}>
                {BLOCK[t]}
              </Btn>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
