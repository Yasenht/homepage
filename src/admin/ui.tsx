import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, CircleAlert, Search, X, type LucideIcon } from 'lucide-react'
import { fmtNumber, fromLocalInput, toLocalInput } from '../cms/format'
import { useDebounced } from '../cms/hooks'
import type { ApiError } from '../cms/http'
import { STATUS } from '../cms/labels'
import type { ContentItem, Status } from '../cms/types'
import type { AskOptions } from './ctx'

type Tone = 'main' | 'plain' | 'quiet' | 'danger'

export function Btn({
  tone = 'plain',
  icon: Icon,
  busy,
  small,
  children,
  className = '',
  ...rest
}: ComponentProps<'button'> & { tone?: Tone; icon?: LucideIcon; busy?: boolean; small?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || busy}
      aria-busy={busy || undefined}
      className={`a-btn is-${tone}${small ? ' is-small' : ''} ${className}`}
    >
      {Icon ? <Icon size={small ? 16 : 18} strokeWidth={1.75} aria-hidden="true" /> : null}
      <span>{children}</span>
    </button>
  )
}

export function LinkBtn({ tone = 'plain', icon: Icon, small, children, ...rest }: ComponentProps<'a'> & { tone?: Tone; icon?: LucideIcon; small?: boolean }) {
  return (
    <a {...rest} className={`a-btn is-${tone}${small ? ' is-small' : ''}`}>
      {Icon ? <Icon size={small ? 16 : 18} strokeWidth={1.75} aria-hidden="true" /> : null}
      <span>{children}</span>
    </a>
  )
}

export function IconBtn({ icon: Icon, label, className = '', ...rest }: Omit<ComponentProps<'button'>, 'children'> & { icon: LucideIcon; label: string }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest} className={`a-iconbtn ${className}`}>
      <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
    </button>
  )
}

/* ---------- Fields ---------- */
export function Field({
  label,
  hint,
  error,
  children,
  wide,
}: {
  label: string
  hint?: ReactNode
  error?: string
  wide?: boolean
  children: (p: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode
}) {
  const id = useId()
  const desc = [hint ? `${id}-h` : '', error ? `${id}-e` : ''].filter(Boolean).join(' ')
  return (
    <div className={`a-field${wide ? ' is-wide' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-describedby': desc || undefined, 'aria-invalid': error ? true : undefined })}
      {error ? (
        <p className="a-field-error" id={`${id}-e`}>
          {error}
        </p>
      ) : null}
      {hint ? (
        <p className="a-field-hint" id={`${id}-h`}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}

type TextProps = {
  label: string
  value: string
  onChange: (v: string) => void
  hint?: ReactNode
  error?: string
  wide?: boolean
}
export function TextField({ label, value, onChange, hint, error, wide, ...rest }: TextProps & Omit<ComponentProps<'input'>, 'onChange' | 'value'>) {
  return (
    <Field label={label} hint={hint} error={error} wide={wide}>
      {(p) => <input {...rest} {...p} value={value} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  )
}
export function AreaField({ label, value, onChange, hint, error, wide, ...rest }: TextProps & Omit<ComponentProps<'textarea'>, 'onChange' | 'value'>) {
  return (
    <Field label={label} hint={hint} error={error} wide={wide}>
      {(p) => <textarea rows={3} {...rest} {...p} value={value} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  )
}
export function SelectField({
  label,
  value,
  onChange,
  options,
  empty,
  hint,
  error,
  wide,
  disabled,
}: TextProps & { options: [string, string][]; empty?: string; disabled?: boolean }) {
  return (
    <Field label={label} hint={hint} error={error} wide={wide}>
      {(p) => (
        <select {...p} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)}>
          {empty !== undefined ? <option value="">{empty}</option> : null}
          {options.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}
export function NumberField({
  label,
  value,
  onChange,
  ...rest
}: { label: string; value: number | null; onChange: (v: number | null) => void; hint?: string; error?: string } & Omit<
  ComponentProps<'input'>,
  'onChange' | 'value'
>) {
  return (
    <TextField label={label} type="number" inputMode="decimal" dir="ltr" value={value === null ? '' : String(value)} onChange={(v) => onChange(v === '' ? null : Number(v))} {...rest} />
  )
}
/** Shows and stores Tripoli time regardless of the device's zone. */
export function WhenField({ label, value, onChange, error }: { label: string; value: string; onChange: (iso: string) => void; error?: string }) {
  return (
    <TextField
      label={label}
      type="datetime-local"
      value={toLocalInput(value)}
      onChange={(v) => onChange(fromLocalInput(v))}
      error={error}
      hint="بتوقيت طرابلس"
    />
  )
}
export function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId()
  return (
    <div className="a-toggle">
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        aria-describedby={hint ? `${id}-h` : undefined}
        onChange={(e) => onChange(e.target.checked)}
      />
      <label htmlFor={id}>{label}</label>
      {hint ? <p id={`${id}-h`}>{hint}</p> : null}
    </div>
  )
}
export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value)
  const slow = useDebounced(text)
  const cb = useRef(onChange)
  cb.current = onChange
  const sent = useRef(value)
  useEffect(() => {
    if (slow !== sent.current) {
      sent.current = slow
      cb.current(slow)
    }
  }, [slow])
  return (
    <label className="a-search">
      <span className="sr-only">{label}</span>
      <Search size={18} strokeWidth={1.75} aria-hidden="true" />
      <input type="search" placeholder={label} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
    </label>
  )
}
export function FilterSelect({ label, value, onChange, options, all }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; all?: string }) {
  return (
    <label className="a-filter">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {all ? <option value="">{all}</option> : null}
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  )
}

/* ---------- Status ---------- */
export function Badge({ tone = 'mute', children }: { tone?: 'mute' | 'ok' | 'warn' | 'bad' | 'info'; children: ReactNode }) {
  return <span className={`a-badge is-${tone}`}>{children}</span>
}
const TONE: Record<Status, ComponentProps<typeof Badge>['tone']> = {
  draft: 'mute',
  in_review: 'warn',
  changes_requested: 'bad',
  scheduled: 'info',
  published: 'ok',
  unpublished: 'mute',
  archived: 'mute',
  trashed: 'mute',
}
export function StatusBadge({ item }: { item: Pick<ContentItem, 'status' | 'live'> }) {
  const revision = item.live && ['draft', 'in_review', 'changes_requested', 'scheduled'].includes(item.status)
  return (
    <span className="a-badges">
      {revision ? <Badge tone="ok">منشور</Badge> : null}
      <Badge tone={TONE[item.status]}>{revision ? `تعديل: ${STATUS[item.status]}` : STATUS[item.status]}</Badge>
    </span>
  )
}

/* ---------- Page structure and states ---------- */
export function Head({ title, lead, children }: { title: string; lead?: ReactNode; children?: ReactNode }) {
  useEffect(() => {
    document.title = `${title} | لوحة إدارة الموقع`
  }, [title])
  return (
    <header className="a-head">
      <div>
        <h1>{title}</h1>
        {lead ? <p>{lead}</p> : null}
      </div>
      {children ? <div className="a-actions">{children}</div> : null}
    </header>
  )
}
export function Panel({ title, action, children, flush, className = '' }: { title?: string; action?: ReactNode; children: ReactNode; flush?: boolean; className?: string }) {
  return (
    <section className={`a-panel${flush ? ' is-flush' : ''} ${className}`}>
      {title ? (
        <header>
          <h2>{title}</h2>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  )
}
export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="a-skeleton" role="status">
      <span className="sr-only">جارٍ التحميل…</span>
      {Array.from({ length: rows }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  )
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="a-empty">
      <h2>{title}</h2>
      {children}
    </div>
  )
}
export function Failed({ error, retry }: { error: ApiError; retry: () => void }) {
  return (
    <div className="a-empty" role="alert">
      <CircleAlert size={24} strokeWidth={1.75} aria-hidden="true" />
      <h2>{error.status === 403 ? 'هذه الصفحة خارج صلاحياتك' : 'تعذر التحميل'}</h2>
      <p>{error.message}</p>
      {error.status === 403 ? (
        <LinkBtn href="#/">اذهب إلى الرئيسية</LinkBtn>
      ) : (
        <Btn onClick={retry}>أعد المحاولة</Btn>
      )}
    </div>
  )
}
export function Pager({ total, offset, limit, onChange }: { total: number; offset: number; limit: number; onChange: (offset: number) => void }) {
  if (total <= limit) return null
  return (
    <nav className="a-pager" aria-label="صفحات القائمة">
      <IconBtn icon={ChevronRight} label="الصفحة السابقة" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))} />
      <span>
        {fmtNumber(offset + 1)} إلى {fmtNumber(Math.min(total, offset + limit))} من {fmtNumber(total)}
      </span>
      <IconBtn icon={ChevronLeft} label="الصفحة التالية" disabled={offset + limit >= total} onClick={() => onChange(offset + limit)} />
    </nav>
  )
}
export function Tabs<T extends string>({ label, value, onChange, tabs }: { label: string; value: T; onChange: (v: T) => void; tabs: [T, string, number?][] }) {
  const ref = useRef<HTMLDivElement>(null)
  const move = (step: number) => {
    const i = tabs.findIndex(([v]) => v === value)
    const next = (i + step + tabs.length) % tabs.length
    onChange(tabs[next][0])
    ref.current?.querySelectorAll('button')[next]?.focus()
  }
  return (
    <div
      className="a-tabs"
      role="tablist"
      aria-label={label}
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') move(1)
        if (e.key === 'ArrowRight') move(-1)
      }}
    >
      {tabs.map(([v, l, n]) => (
        <button key={v} type="button" role="tab" aria-selected={v === value} tabIndex={v === value ? 0 : -1} onClick={() => onChange(v)}>
          {l}
          {n ? <span className="a-count">{fmtNumber(n)}</span> : null}
        </button>
      ))}
    </div>
  )
}

/* ---------- Overlays ---------- */
export function Dialog({ title, onClose, children, foot, size = '' }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode; size?: '' | 'wide' | 'side' }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    const back = document.activeElement as HTMLElement | null
    d?.showModal()
    return () => {
      d?.close()
      back?.focus?.()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={`a-dialog ${size ? `is-${size}` : ''}`}
      aria-labelledby={id}
      onCancel={(e) => {
        // A nested dialog's cancel must not close this one.
        if (e.target !== ref.current) return
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="a-dialog-box">
        <header>
          <h2 id={id}>{title}</h2>
          <IconBtn icon={X} label="إغلاق" onClick={onClose} />
        </header>
        <div className="a-dialog-body">{children}</div>
        {foot ? <footer>{foot}</footer> : null}
      </div>
    </dialog>
  )
}

export function AskDialog({ o, done }: { o: AskOptions; done: (v: string | boolean) => void }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const submit = () => {
    if (o.when) {
      const iso = fromLocalInput(text)
      if (!iso || iso <= new Date().toISOString()) return setError('اختر موعدًا في المستقبل.')
      return done(iso)
    }
    if (o.note?.required && !text.trim()) return setError('هذا الحقل مطلوب.')
    done(o.note ? text.trim() || true : true)
  }
  return (
    <Dialog
      title={o.title}
      onClose={() => done(false)}
      foot={
        <>
          <Btn tone={o.danger ? 'danger' : 'main'} onClick={submit}>
            {o.confirm}
          </Btn>
          <Btn onClick={() => done(false)}>إلغاء</Btn>
        </>
      }
    >
      {o.body ? <p>{o.body}</p> : null}
      {o.note ? <AreaField label={o.note.label} rows={4} value={text} onChange={setText} error={error} /> : null}
      {o.when ? <TextField type="datetime-local" label={o.when.label} hint="بتوقيت طرابلس" value={text} onChange={setText} error={error} /> : null}
    </Dialog>
  )
}

export interface MenuItem {
  label: string
  icon?: LucideIcon
  danger?: boolean
  onClick: () => void
}
/** Popover menu in the top layer, so scrolling tables cannot clip it. */
export function MoreMenu({ label, items, icon: Icon }: { label: string; items: (MenuItem | false | undefined)[]; icon: LucideIcon }) {
  const id = useId()
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const list = items.filter((x): x is MenuItem => !!x)
  if (!list.length) return null
  const place = () => {
    const r = btn.current!.getBoundingClientRect()
    const el = pop.current!
    const h = el.offsetHeight
    const up = r.bottom + h + 8 > window.innerHeight && r.top > h
    el.style.top = `${up ? r.top - h - 6 : r.bottom + 6}px`
    el.style.left = `${Math.min(window.innerWidth - el.offsetWidth - 8, Math.max(8, r.left))}px`
  }
  return (
    <>
      <button ref={btn} type="button" className="a-iconbtn" popoverTarget={id} aria-label={label} title={label}>
        <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <div
        id={id}
        ref={pop}
        popover="auto"
        className="a-menu"
        role="group"
        aria-label={label}
        onToggle={(e) => {
          if (e.newState === 'open') {
            place()
            pop.current?.querySelector('button')?.focus()
          }
        }}
        onKeyDown={(e) => {
          const all = Array.from(pop.current!.querySelectorAll('button'))
          const i = all.indexOf(document.activeElement as HTMLButtonElement)
          if (e.key === 'ArrowDown') all[(i + 1) % all.length].focus()
          else if (e.key === 'ArrowUp') all[(i - 1 + all.length) % all.length].focus()
          else return
          e.preventDefault()
        }}
      >
        {list.map((x) => (
          <button
            key={x.label}
            type="button"
            className={x.danger ? 'is-danger' : ''}
            onClick={() => {
              pop.current?.hidePopover()
              x.onClick()
            }}
          >
            {x.icon ? <x.icon size={17} strokeWidth={1.75} aria-hidden="true" /> : null}
            {x.label}
          </button>
        ))}
      </div>
    </>
  )
}

/** Reorder with buttons: works the same for mouse, touch and keyboard. */
export function move<T>(list: T[], from: number, to: number) {
  if (to < 0 || to >= list.length) return list
  const next = [...list]
  const [x] = next.splice(from, 1)
  next.splice(to, 0, x)
  return next
}
