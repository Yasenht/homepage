import { useState, type FormEvent } from 'react'
import { api } from '../cms/api'
import { Places } from '../cms/Blocks'
import { fmtDateTime } from '../cms/format'
import { toApiError } from '../cms/hooks'
import type { ApiError } from '../cms/http'
import { MESSAGE_KIND, MESSAGE_STATUS } from '../cms/labels'
import { siteContent, useSite } from '../cms/site'
import type { MessageKind } from '../cms/types'
import { PageHead } from './shared'

const EMPTY = { kind: 'message' as MessageKind, name: '', phone: '', email: '', city: '', subject: '', body: '' }

function Text({
  name,
  label,
  value,
  error,
  onChange,
  area,
  optional,
  ...rest
}: {
  name: string
  label: string
  value: string
  error?: string
  onChange: (v: string) => void
  area?: boolean
  optional?: boolean
  type?: string
  autoComplete?: string
  dir?: 'ltr'
}) {
  const props = {
    id: `c-${name}`,
    name,
    value,
    'aria-invalid': !!error,
    'aria-describedby': error ? `c-${name}-e` : undefined,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    ...rest,
  }
  return (
    <div className="pg-field">
      <label htmlFor={props.id}>
        {label} {optional ? <small>(اختياري)</small> : null}
      </label>
      {area ? <textarea rows={6} {...props} /> : <input {...props} />}
      {error ? (
        <p className="pg-error" id={`c-${name}-e`}>
          {error}
        </p>
      ) : null}
    </div>
  )
}

function SendForm() {
  const [v, setV] = useState(EMPTY)
  const [error, setError] = useState<ApiError>()
  const [busy, setBusy] = useState(false)
  const [ref, setRef] = useState('')
  const set = (k: keyof typeof EMPTY) => (x: string) => setV({ ...v, [k]: x })
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(undefined)
    try {
      setRef((await api.public.send(v)).ref)
      setV(EMPTY)
    } catch (x) {
      const err = toApiError(x)
      setError(err)
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    } finally {
      setBusy(false)
    }
  }
  if (ref)
    return (
      <div className="pg-sent" role="status">
        <h2>وصلت رسالتك</h2>
        <p>احتفظ برقم المتابعة، وستحتاج معه إلى الهاتف أو البريد الذي كتبته.</p>
        <p className="pg-ref">
          <bdi>{ref}</bdi>
        </p>
        <button type="button" className="pg-btn" onClick={() => setRef('')}>
          أرسل رسالة أخرى
        </button>
      </div>
    )
  const er = error?.fields ?? {}
  return (
    <form onSubmit={submit} noValidate className="pg-form">
      <h2>أرسل رسالة</h2>
      <fieldset>
        <legend>نوع الرسالة</legend>
        {(Object.keys(MESSAGE_KIND) as MessageKind[]).map((k) => (
          <label key={k}>
            <input type="radio" name="kind" checked={v.kind === k} onChange={() => setV({ ...v, kind: k })} />
            {MESSAGE_KIND[k]}
          </label>
        ))}
      </fieldset>
      <Text name="name" label="الاسم" value={v.name} onChange={set('name')} error={er.name} autoComplete="name" />
      <div className="pg-two">
        <Text name="phone" label="الهاتف" type="tel" dir="ltr" value={v.phone} onChange={set('phone')} error={er.phone} autoComplete="tel" />
        <Text name="email" label="البريد الإلكتروني" type="email" dir="ltr" value={v.email} onChange={set('email')} error={er.email} autoComplete="email" />
      </div>
      <Text name="city" label="المدينة أو البلدية" optional value={v.city} onChange={set('city')} />
      <Text name="subject" label="الموضوع" value={v.subject} onChange={set('subject')} error={er.subject} />
      <Text name="body" label="الرسالة" area value={v.body} onChange={set('body')} error={er.body} />
      {error ? (
        <p className="pg-error" role="alert">
          {error.message}
        </p>
      ) : null}
      <button type="submit" className="pg-btn is-main" disabled={busy}>
        {busy ? 'جارٍ الإرسال…' : 'أرسل الرسالة'}
      </button>
    </form>
  )
}

function Track() {
  const [ref, setRef] = useState('')
  const [contact, setContact] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [found, setFound] = useState<Awaited<ReturnType<typeof api.public.track>>>()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setFound(undefined)
    try {
      setFound(await api.public.track(ref, contact))
    } catch (x) {
      setError(toApiError(x).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="pg-form pg-track">
      <h2>تابع رسالتك</h2>
      <Text name="ref" label="رقم المتابعة" dir="ltr" value={ref} onChange={setRef} />
      <Text name="contact" label="الهاتف أو البريد المستخدم" dir="ltr" value={contact} onChange={setContact} />
      <button type="submit" className="pg-btn" disabled={busy || !ref || !contact}>
        {busy ? 'جارٍ البحث…' : 'اعرض الحالة'}
      </button>
      {error ? (
        <p className="pg-error" role="alert">
          {error}
        </p>
      ) : null}
      {found ? (
        <div className="pg-found" role="status">
          <h3>{found.subject}</h3>
          <p>
            الحالة: <strong>{MESSAGE_STATUS[found.status]}</strong>
          </p>
          <p>أُرسلت {fmtDateTime(found.createdAt)}</p>
          {found.replies.map((r) => (
            <blockquote key={r.at}>
              {r.text}
              <small>{fmtDateTime(r.at)}</small>
            </blockquote>
          ))}
        </div>
      ) : null}
    </form>
  )
}

export default function Contact() {
  const s = useSite()
  const c = siteContent(s).contact
  const social = (
    [
      ['فيسبوك', c.facebook],
      ['يوتيوب', c.youtube],
      ['إكس', c.x],
    ] as const
  ).filter(([, href]) => href)
  return (
    <>
      <PageHead title="تواصل معنا" lead="استفسار عن مشروع أو بئر، أو شكوى، أو مقترح." />
      <div className="pg-split">
        <SendForm />
        <div className="pg-side">
          <Track />
          <dl className="pg-facts">
            {c.phone ? (
              <div>
                <dt>الهاتف</dt>
                <dd>
                  <a href={c.phoneHref} dir="ltr">
                    {c.phone}
                  </a>
                </dd>
              </div>
            ) : null}
            {c.email ? (
              <div>
                <dt>البريد الإلكتروني</dt>
                <dd>
                  <a href={`mailto:${c.email}`}>{c.email}</a>
                </dd>
              </div>
            ) : null}
            {c.address ? (
              <div>
                <dt>المقر</dt>
                <dd>{c.address}</dd>
              </div>
            ) : null}
            {s?.hours ? (
              <div>
                <dt>أوقات العمل</dt>
                <dd>{s.hours}</dd>
              </div>
            ) : null}
            {social.length ? (
              <div>
                <dt>حساباتنا</dt>
                <dd className="pg-social">
                  {social.map(([label, href]) => (
                    <a key={label} href={href} target="_blank" rel="noopener noreferrer">
                      {label}
                      <span className="sr-only"> (يفتح في نافذة جديدة)</span>
                    </a>
                  ))}
                </dd>
              </div>
            ) : null}
          </dl>
          {s ? <Places places={[{ name: 'المقر على الخريطة', lat: s.mapLat, lng: s.mapLng }]} /> : null}
        </div>
      </div>
    </>
  )
}
