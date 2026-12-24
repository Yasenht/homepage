import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Clock, LoaderCircle, LocateFixed, MapPin, Smartphone } from 'lucide-react'
import { Arrow, Eyebrow } from '../components/ui'
import { directions, telHref } from '../cms/branches'
import { innerBase, useSay } from '../cms/lang'
import type { Branch, Lang } from '../cms/types'
import BranchMap, { LOGO } from './BranchMap'
import './branches.css'
import { countLabel, nearest } from './geo'

const GROUPS = [
  ['tripoli', 'داخل طرابلس', 'In Tripoli'],
  ['outside', 'خارج طرابلس', 'Outside Tripoli'],
] as const

const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' }

function Logo({ src, size }: { src: string; size: 36 | 44 }) {
  return (
    <span className={`br-logo br-logo-${size}`}>
      <img src={src} alt="" width={size - 8} height={size - 8} />
    </span>
  )
}

function Card({ b, logo, dir, href, announce }: { b: Branch; logo: string; dir: 'rtl' | 'ltr'; href: string; announce: boolean }) {
  const say = useSay()
  const { phones } = b
  const call = phones.map(telHref).find(Boolean)
  return (
    <div className="br-card" aria-live={announce ? 'polite' : 'off'}>
      <div className="br-card-in" key={b.id}>
        <div className="br-card-head">
          <Logo src={logo} size={44} />
          <div>
            <h3>{b.name}</h3>
            <p>{b.isMain ? say(`الموقع الرئيسي · ${b.city}`, `Main location · ${b.city}`) : b.city}</p>
          </div>
        </div>
        <ul className="br-facts">
          {b.address ? (
            <li>
              <MapPin size={18} strokeWidth={1.75} aria-hidden="true" />
              <span className="sr-only">{say('العنوان: ', 'Address: ')}</span>
              <span>{b.address}</span>
            </li>
          ) : null}
          {b.hours ? (
            <li>
              <Clock size={18} strokeWidth={1.75} aria-hidden="true" />
              <span className="sr-only">{say('ساعات العمل: ', 'Working hours: ')}</span>
              <span>{b.hours}</span>
            </li>
          ) : null}
          {phones.map((p) => (
            <li key={p}>
              <Smartphone size={18} strokeWidth={1.75} aria-hidden="true" />
              <span className="sr-only">{say('الهاتف: ', 'Phone: ')}</span>
              {telHref(p) ? (
                <a href={telHref(p)} dir="ltr">
                  {p}
                </a>
              ) : (
                <span dir="ltr">{p}</span>
              )}
            </li>
          ))}
        </ul>
        <div className="br-actions">
          <a className="br-go" href={href}>
            {say('التفاصيل والصور', 'Details and photos')}
            <Arrow dir={dir} />
          </a>
          {call ? (
            <a className="br-call" href={call}>
              {say('اتصل', 'Call')}
            </a>
          ) : null}
        </div>
        <a className="br-page" href={directions(b)} {...NEW_TAB}>
          {say('الاتجاهات على الخريطة', 'Directions on the map')}
          <span className="sr-only"> ({say('يفتح في نافذة جديدة', 'opens in a new window')})</span>
        </a>
      </div>
    </div>
  )
}

const PROBLEM: Record<number, [ar: string, en: string]> = {
  1: ['لم تسمح بمعرفة مكانك. فعّل الإذن من إعدادات المتصفح، أو اختر الموقع من القائمة.', 'You did not share where you are. Allow it in your browser settings, or choose a location from the list.'],
  2: ['تعذّر تحديد مكانك الآن. تأكد من تشغيل خدمة تحديد المكان ثم أعد المحاولة.', 'We could not find where you are. Check that location services are on, then try again.'],
  3: ['استغرق تحديد مكانك وقتًا طويلًا. أعد المحاولة، أو اختر الموقع من القائمة.', 'Finding where you are took too long. Try again, or choose a location from the list.'],
}

export default function Branches({ branches, lang, n, logo = LOGO }: { branches: Branch[]; lang: Lang; n: number; logo?: string }) {
  const say = useSay()
  const dir = lang === 'en' ? 'ltr' : 'rtl'
  const [selectedId, setSelectedId] = useState(() => (branches.find((b) => b.isMain) ?? branches[0]).id)
  const [open, setOpen] = useState(false)
  const [locating, setLocating] = useState(false)
  const [note, setNote] = useState('')
  /** The card is read out when the map or the nearest button chose it; a row already says its own name. */
  const [announce, setAnnounce] = useState(false)
  const pointing = useRef<ReturnType<typeof setTimeout>>(undefined)
  const list = useRef<HTMLDivElement>(null)
  const page = (b: Branch) => `/pages/${innerBase(lang)}/branches/${encodeURIComponent(b.id)}`
  const alive = useRef(true)
  const selected = branches.find((b) => b.id === selectedId)!

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      clearTimeout(pointing.current)
    }
  }, [])

  /** Brings the row into view inside the list only, so the page never moves. */
  function reveal(id: string) {
    const box = list.current
    const row = box?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)
    if (!box || !row) return
    const b = box.getBoundingClientRect()
    const r = row.getBoundingClientRect()
    const heading = 40
    const by = r.top < b.top + heading ? r.top - b.top - heading : r.bottom > b.bottom ? r.bottom - b.bottom + 8 : 0
    if (by) box.scrollBy({ top: by, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }

  function select(id: string) {
    setAnnounce(true)
    setSelectedId(id)
    setNote('')
    reveal(id)
  }

  /** Pointing at a row, or reaching it by keyboard, shows it on the map; pressing it opens its page. */
  function point(id: string, wait = 0) {
    clearTimeout(pointing.current)
    if (id === selectedId) return
    pointing.current = setTimeout(() => {
      setAnnounce(false)
      setSelectedId(id)
      setNote('')
    }, wait)
  }

  function find() {
    if (!('geolocation' in navigator)) {
      setNote(say('متصفحك لا يدعم تحديد مكانك. اختر الموقع من القائمة.', 'Your browser cannot find where you are. Choose a location from the list.'))
      return
    }
    setLocating(true)
    setNote('')
    // The position is used here in the browser and then dropped.
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!alive.current) return
        const { branch, km } = nearest(branches, coords.latitude, coords.longitude)
        setLocating(false)
        select(branch.id)
        setNote(
          say(
            `أقرب موقع إليك: ${branch.name}، ${km < 1 ? 'على بعد أقل من كيلومتر' : `على بعد ${Math.round(km)} كم تقريبًا`}.`,
            `Nearest to you: ${branch.name}, ${km < 1 ? 'less than a kilometre away' : `about ${Math.round(km)} km away`}.`,
          ),
        )
      },
      (e) => {
        if (!alive.current) return
        setLocating(false)
        setNote(say(...(PROBLEM[e.code] ?? PROBLEM[2])))
      },
      { timeout: 10000, maximumAge: 60000 },
    )
  }

  return (
    <section id="branches" className="section branches" aria-labelledby="branches-title">
      <div className="shell">
        <Eyebrow n={n} as="h2" id="branches-title">
          {say('مواقع خدماتنا', 'Our service locations')}
        </Eyebrow>
        <div className="br-grid">
          <BranchMap branches={branches} selectedId={selectedId} onSelect={select} logo={logo}>
            <Card b={selected} logo={logo} dir={dir} href={page(selected)} announce={announce} />
          </BranchMap>

          <div className="br-side">
            <p className="br-count">{countLabel(branches.length, lang)}</p>
            <button type="button" className="br-toggle" aria-expanded={open} aria-controls="branches-list" onClick={() => setOpen(!open)}>
              {open ? say('إخفاء القائمة', 'Hide the list') : say('عرض كل المواقع', 'Show all locations')}
              <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <div className={`br-list${open ? ' is-open' : ''}`} id="branches-list" ref={list}>
              {GROUPS.map(([group, title, titleEn]) => {
                const rows = branches.filter((b) => b.group === group)
                return rows.length ? (
                  <section key={group} aria-labelledby={`branches-${group}`}>
                    <h3 id={`branches-${group}`}>{say(title, titleEn)}</h3>
                    <ul>
                      {rows.map((b) => (
                        <li key={b.id}>
                          <a className={`br-row${b.id === selectedId ? ' is-on' : ''}`} data-id={b.id} href={page(b)} onFocus={() => point(b.id)} onPointerEnter={(e) => e.pointerType === 'mouse' && point(b.id, 90)} onPointerLeave={() => clearTimeout(pointing.current)}>
                            <Logo src={logo} size={36} />
                            <span className="br-row-text">
                              <span className="br-name">
                                <span>{b.name}</span>
                                {b.isMain ? <span className="br-badge">{say('الموقع الرئيسي', 'Main location')}</span> : null}
                              </span>
                              {b.phones.length ? (
                                <span className="br-phones" dir="ltr">
                                  {b.phones.join(' · ')}
                                </span>
                              ) : null}
                            </span>
                            <span className="br-status">
                              <Arrow dir={dir} />
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null
              })}
            </div>
            <button type="button" className="br-find" onClick={find} aria-disabled={locating}>
              {locating ? <LoaderCircle className="br-spin" size={18} strokeWidth={1.75} aria-hidden="true" /> : <LocateFixed size={18} strokeWidth={1.75} aria-hidden="true" />}
              {locating ? say('جارٍ تحديد مكانك…', 'Finding where you are…') : say('اعثر على أقرب موقع', 'Find the nearest location')}
            </button>
            <p className="br-note" role="status">
              {note || say('نستخدم مكانك فقط لإيجاد أقرب موقع إليك.', 'We use where you are only to find the location nearest to you.')}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
