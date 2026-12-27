import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { api } from '../cms/api'
import { fmtDate, fmtDateTime, fold } from '../cms/format'
import { toApiError } from '../cms/hooks'
import { MESSAGE_KIND, MESSAGE_KIND_EN, MESSAGE_STATUS, MESSAGE_STATUS_EN } from '../cms/labels'
import { useLang, useSay } from '../cms/lang'
import type { MyMessage, useMyMessages } from '../cms/sent'
import { Nothing } from './shared'

/** The server allows 20 questions an hour, so it is asked about a few messages and not on every look. */
const FRESH = 30 * 60_000
const REOPENED = 2 * 60_000
const AT_ONCE = 5

export default function MyMessages({ list, change, onWrite }: { list: MyMessage[]; change: ReturnType<typeof useMyMessages>[1]; onWrite: () => void }) {
  const lang = useLang()
  const say = useSay()
  const en = lang === 'en'
  const kinds = en ? MESSAGE_KIND_EN : MESSAGE_KIND
  const statuses = en ? MESSAGE_STATUS_EN : MESSAGE_STATUS
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState('')
  const [busy, setBusy] = useState('')
  const [failed, setFailed] = useState<{ ref: string; status: number }>()

  const check = async (m: MyMessage) => {
    const { status, subject, createdAt, replies } = await api.public.track(m.ref, m.contact)
    change((l) => l.map((x) => (x.ref === m.ref ? { ...x, status, subject, createdAt, replies, checkedAt: Date.now() } : x)))
  }

  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    const old = list.filter((m) => m.status !== 'closed' && Date.now() - m.checkedAt > FRESH).slice(0, AT_ONCE)
    // Quietly: the last known state is on the screen already.
    void Promise.allSettled(old.map(check))
    // Once for each visit to the list.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])

  const toggle = async (m: MyMessage) => {
    if (open === m.ref) return setOpen('')
    setOpen(m.ref)
    setFailed(undefined)
    if (Date.now() - m.checkedAt < REOPENED) return
    setBusy(m.ref)
    try {
      await check(m)
    } catch (e) {
      setFailed({ ref: m.ref, status: toApiError(e).status })
    } finally {
      setBusy((b) => (b === m.ref ? '' : b))
    }
  }

  const clear = () => {
    if (window.confirm(say('هل تمسح القائمة من هذا الجهاز؟ رسائلك تبقى عند الجهاز، لكنك ستحتاج إلى أرقام المتابعة لتتابعها.', 'Clear the list from this device? We keep your messages, but you will need their reference numbers to follow them up.'))) change(() => [])
  }

  if (!list.length)
    return (
      <Nothing title={say('لا توجد شكاوى سابقة على هذا الجهاز', 'No earlier messages on this device')}>
        <p>{say('كل رسالة أو شكوى ترسلها من هنا تظهر في هذه القائمة مع حالتها والرد عليها.', 'Each message you send from here appears in this list with its status and our reply.')}</p>
        <button type="button" className="pg-btn" onClick={onWrite}>
          {say('أرسل رسالة أو شكوى', 'Send a message')}
        </button>
      </Nothing>
    )

  // Numbers may be typed with Arabic digits.
  const words = fold(q.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)))
  const shown = list.filter((m) => (!kind || m.kind === kind) && (!status || m.status === status) && fold(`${m.ref} ${m.subject} ${m.body}`).includes(words))
  return (
    <>
      <div className="pg-mine-filters">
        <label className="pg-field">
          <span>{say('ابحث في شكاواك', 'Search your messages')}</span>
          <span className="pg-search-box">
            <Search size={18} strokeWidth={1.75} aria-hidden="true" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={say('رقم المتابعة أو كلمة من الموضوع', 'Reference number or a word')} autoComplete="off" />
          </span>
        </label>
        <label className="pg-field">
          <span>{say('النوع', 'Type')}</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">{say('كل الأنواع', 'All types')}</option>
            {Object.entries(kinds).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="pg-field">
          <span>{say('الحالة', 'Status')}</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{say('كل الحالات', 'All statuses')}</option>
            {Object.entries(statuses).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="sr-only" role="status">
        {say(`المعروض ${shown.length} من ${list.length}`, `Showing ${shown.length} of ${list.length}`)}
      </p>
      {shown.length ? (
        <ul className="pg-mine">
          {shown.map((m) => {
            const on = open === m.ref
            return (
              <li key={m.ref} className={on ? 'is-open' : ''}>
                <h2>
                  <button type="button" aria-expanded={on} aria-controls={`m-${m.ref}`} onClick={() => void toggle(m)}>
                    <span>
                      <strong>{m.subject}</strong>
                      <small>
                        <span>{kinds[m.kind]}</span>
                        <bdi>{m.ref}</bdi>
                        <time dateTime={m.createdAt}>{fmtDate(m.createdAt, lang)}</time>
                      </small>
                    </span>
                    <span className={`pg-mine-status is-${m.status}`}>{statuses[m.status]}</span>
                    <ChevronDown size={20} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </h2>
                <div id={`m-${m.ref}`} className="pg-mine-body" hidden={!on}>
                  <h3>{say('رسالتك', 'Your message')}</h3>
                  <p>{m.body}</p>
                  {m.replies.map((r) => (
                    <div key={r.at} className="pg-mine-reply">
                      <h3>
                        {say('رد الجهاز،', 'Our reply,')} <time dateTime={r.at}>{fmtDateTime(r.at, lang)}</time>
                      </h3>
                      <p>{r.text}</p>
                    </div>
                  ))}
                  <div className="pg-mine-note" role="status">
                    {busy === m.ref
                      ? say('نتحقق من آخر حالة…', 'Checking the latest status…')
                      : failed?.ref === m.ref
                        ? failed.status === 404
                          ? say('لم نعد نجد هذه الرسالة عند الجهاز. المعروض آخر ما وصلنا عنها.', 'We can no longer find this message. This is the last we know of it.')
                          : say('تعذّر التحقق من آخر حالة. المعروض آخر ما وصلنا، فأعد المحاولة بعد قليل.', 'We could not check the latest status. This is the last we know, so try again in a while.')
                        : m.replies.length
                          ? null
                          : say('لا يوجد رد بعد.', 'No reply yet.')}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <Nothing title={say('لا توجد نتائج بهذه الشروط', 'Nothing matches these filters')}>
          <button
            type="button"
            className="pg-btn"
            onClick={() => {
              setQ('')
              setKind('')
              setStatus('')
            }}
          >
            {say('امسح الشروط', 'Clear filters')}
          </button>
        </Nothing>
      )}
      <div className="pg-mine-foot">
        <p>{say('هذه القائمة محفوظة في هذا الجهاز فقط، ولا تظهر لزوار الموقع الآخرين.', 'This list is kept on this device only. Other visitors to the site cannot see it.')}</p>
        <button type="button" onClick={clear}>
          {say('امسح القائمة من هذا الجهاز', 'Clear the list from this device')}
        </button>
      </div>
    </>
  )
}
