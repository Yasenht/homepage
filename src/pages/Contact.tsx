import { useState, type FormEvent } from 'react'
import { api } from '../cms/api'
import { Places } from '../cms/Blocks'
import { fmtDateTime } from '../cms/format'
import { toApiError } from '../cms/hooks'
import type { ApiError } from '../cms/http'
import { MESSAGE_KIND, MESSAGE_KIND_EN, MESSAGE_STATUS, MESSAGE_STATUS_EN } from '../cms/labels'
import { useLang, useSay } from '../cms/lang'
import { siteContent, useSite } from '../cms/site'
import type { MessageKind } from '../cms/types'
import { PageHead } from './shared'

/** The server words its errors in Arabic. */
const ERROR_EN: Record<string, string> = {
  name: 'Enter your name.',
  phone: 'Enter a phone number or an email so we can reply.',
  email: 'Enter a valid email address.',
  subject: 'Enter a subject.',
  body: 'Write your message.',
}
const failedEn = (e: ApiError) =>
  e.status === 422 ? 'Check the marked fields, then try again.' : e.status === 429 ? 'Too many attempts. Wait a while, then try again.' : 'This did not work. Check your connection, then try again.'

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
  const say = useSay()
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
        {label} {optional ? <small>({say('اختياري', 'optional')})</small> : null}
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
  const lang = useLang()
  const say = useSay()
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
        <h2>{say('وصلت رسالتك', 'We received your message')}</h2>
        <p>{say('احتفظ برقم المتابعة، وستحتاج معه إلى الهاتف أو البريد الذي كتبته.', 'Keep this reference number. To follow up you will need it with the phone or email you entered.')}</p>
        <p className="pg-ref">
          <bdi>{ref}</bdi>
        </p>
        <button type="button" className="pg-btn" onClick={() => setRef('')}>
          {say('أرسل رسالة أخرى', 'Send another message')}
        </button>
      </div>
    )
  const er = lang === 'en' ? Object.fromEntries(Object.keys(error?.fields ?? {}).map((k) => [k, ERROR_EN[k] ?? 'Check this field.'])) : (error?.fields ?? {})
  return (
    <form onSubmit={submit} noValidate className="pg-form">
      <h2>{say('أرسل رسالة', 'Send a message')}</h2>
      <fieldset>
        <legend>{say('نوع الرسالة', 'Type of message')}</legend>
        {(Object.keys(MESSAGE_KIND) as MessageKind[]).map((k) => (
          <label key={k}>
            <input type="radio" name="kind" checked={v.kind === k} onChange={() => setV({ ...v, kind: k })} />
            {(lang === 'en' ? MESSAGE_KIND_EN : MESSAGE_KIND)[k]}
          </label>
        ))}
      </fieldset>
      <Text name="name" label={say('الاسم', 'Name')} value={v.name} onChange={set('name')} error={er.name} autoComplete="name" />
      <div className="pg-two">
        <Text name="phone" label={say('الهاتف', 'Phone')} type="tel" dir="ltr" value={v.phone} onChange={set('phone')} error={er.phone} autoComplete="tel" />
        <Text name="email" label={say('البريد الإلكتروني', 'Email')} type="email" dir="ltr" value={v.email} onChange={set('email')} error={er.email} autoComplete="email" />
      </div>
      <Text name="city" label={say('المدينة أو البلدية', 'Town or municipality')} optional value={v.city} onChange={set('city')} />
      <Text name="subject" label={say('الموضوع', 'Subject')} value={v.subject} onChange={set('subject')} error={er.subject} />
      <Text name="body" label={say('الرسالة', 'Message')} area value={v.body} onChange={set('body')} error={er.body} />
      {error ? (
        <p className="pg-error" role="alert">
          {say(error.message, failedEn(error))}
        </p>
      ) : null}
      <button type="submit" className="pg-btn is-main" disabled={busy}>
        {busy ? say('جارٍ الإرسال…', 'Sending…') : say('أرسل الرسالة', 'Send message')}
      </button>
    </form>
  )
}

function Track() {
  const lang = useLang()
  const say = useSay()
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
      const err = toApiError(x)
      setError(say(err.message, err.status === 404 ? 'No message matches this number and contact.' : failedEn(err)))
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="pg-form pg-track">
      <h2>{say('تابع رسالتك', 'Follow up on a message')}</h2>
      <Text name="ref" label={say('رقم المتابعة', 'Reference number')} dir="ltr" value={ref} onChange={setRef} />
      <Text name="contact" label={say('الهاتف أو البريد المستخدم', 'Phone or email you used')} dir="ltr" value={contact} onChange={setContact} />
      <button type="submit" className="pg-btn" disabled={busy || !ref || !contact}>
        {busy ? say('جارٍ البحث…', 'Searching…') : say('اعرض الحالة', 'Show status')}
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
            {say('الحالة:', 'Status:')} <strong>{(lang === 'en' ? MESSAGE_STATUS_EN : MESSAGE_STATUS)[found.status]}</strong>
          </p>
          <p>
            {say('أُرسلت', 'Sent')} {fmtDateTime(found.createdAt, lang)}
          </p>
          {found.replies.map((r) => (
            <blockquote key={r.at}>
              {r.text}
              <small>{fmtDateTime(r.at, lang)}</small>
            </blockquote>
          ))}
        </div>
      ) : null}
    </form>
  )
}

export default function Contact() {
  const s = useSite()
  const lang = useLang()
  const say = useSay()
  const c = siteContent(s, lang).contact
  const hours = lang === 'en' ? s?.en?.hours : s?.hours
  const social = (
    [
      [say('فيسبوك', 'Facebook'), c.facebook],
      [say('يوتيوب', 'YouTube'), c.youtube],
      [say('إكس', 'X'), c.x],
    ] as const
  ).filter(([, href]) => href)
  return (
    <>
      <PageHead title={say('تواصل معنا', 'Contact us')} lead={say('استفسار عن مشروع أو بئر، أو شكوى، أو مقترح.', 'A question about a project or a well, a complaint or a suggestion.')} />
      <div className="pg-split">
        <SendForm />
        <div className="pg-side">
          <Track />
          <dl className="pg-facts">
            {c.phone ? (
              <div>
                <dt>{say('الهاتف', 'Phone')}</dt>
                <dd>
                  <a href={c.phoneHref} dir="ltr">
                    {c.phone}
                  </a>
                </dd>
              </div>
            ) : null}
            {c.email ? (
              <div>
                <dt>{say('البريد الإلكتروني', 'Email')}</dt>
                <dd>
                  <a href={`mailto:${c.email}`}>{c.email}</a>
                </dd>
              </div>
            ) : null}
            {c.address ? (
              <div>
                <dt>{say('المقر', 'Headquarters')}</dt>
                <dd>{c.address}</dd>
              </div>
            ) : null}
            {hours ? (
              <div>
                <dt>{say('أوقات العمل', 'Opening hours')}</dt>
                <dd>{hours}</dd>
              </div>
            ) : null}
            {social.length ? (
              <div>
                <dt>{say('حساباتنا', 'Our accounts')}</dt>
                <dd className="pg-social">
                  {social.map(([label, href]) => (
                    <a key={label} href={href} target="_blank" rel="noopener noreferrer">
                      {label}
                      <span className="sr-only"> ({say('يفتح في نافذة جديدة', 'opens in a new tab')})</span>
                    </a>
                  ))}
                </dd>
              </div>
            ) : null}
          </dl>
          {s ? <Places places={[{ name: say('المقر على الخريطة', 'Headquarters'), lat: s.mapLat, lng: s.mapLng }]} /> : null}
        </div>
      </div>
    </>
  )
}
