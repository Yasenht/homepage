import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import { Check, ChevronDown, ChevronUp, Minus, Plus, X } from 'lucide-react'
import { distance } from '../branches/geo'
import { inLibya } from '../cms/branches'
import { CITIES, useMyCities, type City } from './cities'
import { Btn, TextField } from './ui'

type Place = { lat: number; lng: number }
type View = Place & { z: number }
type Xy = { x: number; y: number }

const TILE = 256
const [FAR, CLOSE] = [5, 19]
/** Room the question needs above the point: the pin, the box and its arrow. */
const ASK = { w: 236, above: 196 }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const toXy = (p: Place, z: number): Xy => {
  const s = TILE * 2 ** z
  return { x: ((p.lng + 180) / 360) * s, y: ((1 - Math.asinh(Math.tan((p.lat * Math.PI) / 180)) / Math.PI) / 2) * s }
}
const toPlace = ({ x, y }: Xy, z: number): Place => {
  const s = TILE * 2 ** z
  return { lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / s))) * 180) / Math.PI, lng: (x / s) * 360 - 180 }
}
const inside = (p: Place): Place => ({ lat: clamp(p.lat, 19, 33.5), lng: clamp(p.lng, 9, 25.5) })
const round = (p: Place): Place => ({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) })

function Tiles({ view, size, z, onLoad, onError }: { view: View; size: { w: number; h: number }; z: number; onLoad?: () => void; onError?: () => void }) {
  const c = toXy(view, view.z)
  const side = TILE * 2 ** (view.z - z)
  const [left, top] = [c.x - size.w / 2, c.y - size.h / 2]
  const list = []
  for (let x = Math.floor(left / side); x * side < left + size.w; x++)
    for (let y = Math.floor(top / side); y * side < top + size.h; y++)
      list.push(
        <img
          key={`${z}/${x}/${y}`}
          src={`https://tile.openstreetmap.org/${z}/${x}/${y}.png`}
          alt=""
          draggable={false}
          onLoad={onLoad}
          onError={onError}
          style={{ width: side, height: side, transform: `translate(${Math.round(x * side - left)}px, ${Math.round(y * side - top)}px)` }}
        />,
      )
  return list
}

/** Picks a point by pressing on a street map, then confirming it. */
export function PlacePicker({
  ref,
  value,
  onChange,
  onAsking,
  error,
  cities,
}: {
  ref?: Ref<HTMLDivElement>
  value: Place | null
  onChange: (p: Place) => void
  /** Tells the form that a point waits for its confirmation. */
  onAsking: (on: boolean) => void
  error?: string
  /** Cities of the saved locations: they become buttons too. */
  cities: City[]
}) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const confirm = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [view, setView] = useState<View>(() => (value ? { ...value, z: 15 } : { ...CITIES[0], z: 12 }))
  const [asked, setAsked] = useState<Place>()
  const [failed, setFailed] = useState(false)
  const [turn, setTurn] = useState(0)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState('')
  const [mine, setMine] = useMyCities()

  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const ask = (p: Place | undefined) => {
    setAsked(p && round(p))
    onAsking(!!p)
  }
  /** Keeps the point under `at` where it is while the scale changes. */
  const zoom = (by: number, at: Xy = { x: 0, y: 0 }) =>
    setView((v) => {
      const z = clamp(v.z + by, FAR, CLOSE)
      const c = toXy(v, v.z)
      const k = 2 ** (z - v.z)
      return { ...inside(toPlace({ x: (c.x + at.x) * k - at.x, y: (c.y + at.y) * k - at.y }, z)), z }
    })
  const pan = (from: View, dx: number, dy: number) => {
    const c = toXy(from, from.z)
    setView({ ...inside(toPlace({ x: c.x - dx, y: c.y - dy }, from.z)), z: from.z })
  }

  // React listens to the wheel passively, which would scroll the form as well.
  useEffect(() => {
    const el = surface.current!
    let sum = 0
    let last = 0
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      sum += e.deltaY * (e.deltaMode ? 30 : 1) * (e.ctrlKey ? 5 : 1)
      if (Math.abs(sum) < 60 || e.timeStamp - last < 140) return
      const r = el.getBoundingClientRect()
      zoom(sum < 0 ? 1 : -1, { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 })
      sum = 0
      last = e.timeStamp
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])

  // Someone on the keyboard goes on to the question once it is on the page.
  const byKey = useRef(false)
  useEffect(() => {
    if (asked && byKey.current) confirm.current?.querySelector('button')?.focus()
    byKey.current = false
  }, [asked])

  const fingers = useRef(new Map<number, Xy>())
  const drag = useRef<{ at: Xy; view: View; moved: boolean; gap: number }>(undefined)
  const gap = () => {
    const [a, b] = [...fingers.current.values()]
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }
  const down = (e: PointerEvent) => {
    if (e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    drag.current = { at: { x: e.clientX, y: e.clientY }, view, moved: fingers.current.size > 1, gap: gap() }
  }
  const moveTo = (e: PointerEvent) => {
    const d = drag.current
    if (!d || !fingers.current.has(e.pointerId)) return
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (fingers.current.size > 1) {
      const now = gap()
      const by = Math.round(Math.log2(now / d.gap) * 1.5)
      if (!by) return
      const r = surface.current!.getBoundingClientRect()
      const [a, b] = [...fingers.current.values()]
      zoom(by, { x: (a.x + b.x) / 2 - r.left - r.width / 2, y: (a.y + b.y) / 2 - r.top - r.height / 2 })
      d.gap = now
      return
    }
    const [dx, dy] = [e.clientX - d.at.x, e.clientY - d.at.y]
    if (!d.moved && Math.hypot(dx, dy) < 6) return
    d.moved = true
    pan(d.view, dx, dy)
  }
  const up = (e: PointerEvent) => {
    const d = drag.current
    fingers.current.delete(e.pointerId)
    const rest = [...fingers.current.values()][0]
    // The finger that stays goes on moving the map from where it is now.
    drag.current = rest && { at: rest, view, moved: true, gap: 0 }
    if (!d || d.moved || rest || e.type === 'pointercancel') return
    const r = surface.current!.getBoundingClientRect()
    const c = toXy(view, view.z)
    ask(toPlace({ x: c.x + e.clientX - r.left - r.width / 2, y: c.y + e.clientY - r.top - r.height / 2 }, view.z))
  }
  const keys = (e: KeyboardEvent) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }
    if (step[e.key]) pan(view, ...step[e.key])
    else if (e.key === '+' || e.key === '=') zoom(1)
    else if (e.key === '-') zoom(-1)
    else if (e.key === 'Enter' || e.key === ' ') {
      byKey.current = true
      ask(view)
    } else return
    e.preventDefault()
  }

  const known = [...CITIES, ...mine]
  const all = [...known, ...cities.filter((c, i) => !known.some((k) => k.name === c.name) && cities.findIndex((x) => x.name === c.name) === i)]
  const here = all.map((c) => ({ c, km: distance(view.lat, view.lng, c.lat, c.lng) })).sort((a, b) => a.km - b.km)[0]
  const current = here.km < 12 ? here.c.name : ''
  const shown = open ? all : all.filter((c, i) => i < 4 || mine.some((m) => m.name === c.name) || c.name === current)
  const go = (c: City) => {
    setView({ lat: c.lat, lng: c.lng, z: 13 })
    ask(undefined)
    setOpen(false)
  }
  const addCity = () => {
    const n = name.trim()
    if (!n) return setNameError('اكتب اسم المدينة.')
    if (all.some((c) => c.name === n)) return setNameError('هذه المدينة موجودة في الأزرار.')
    if (!setMine((l) => [...l, { name: n, ...round(view) }])) return setNameError('المتصفح لا يسمح بحفظ الزر.')
    setName('')
    setNameError('')
    setOpen(false)
  }

  const point = asked ?? value
  const c = toXy(view, view.z)
  const at = point && { x: toXy(point, view.z).x - c.x + size.w / 2, y: toXy(point, view.z).y - c.y + size.h / 2 }
  const seen = at && at.x >= 0 && at.x <= size.w && at.y >= 0 && at.y <= size.h
  const outside = asked && !inLibya(asked.lat, asked.lng)
  const askX = at ? clamp(at.x, ASK.w / 2 + 8, Math.max(ASK.w / 2 + 8, size.w - ASK.w / 2 - 8)) : 0

  return (
    <div ref={ref} className="a-picker" role="group" aria-labelledby={`${id}-t`} aria-describedby={error ? `${id}-e` : undefined}>
      <p className="a-label" id={`${id}-t`}>
        المكان على الخريطة
      </p>
      <p className="a-soft" id={`${id}-h`}>
        اختر المدينة، ثم اضغط على مكان الموقع.
      </p>
      <div className="a-cities">
        {shown.map((x) => (
          <span key={x.name} className={open && mine.some((m) => m.name === x.name) ? 'is-mine' : undefined}>
            <button type="button" aria-pressed={x.name === current} onClick={() => go(x)}>
              {x.name}
            </button>
            {open && mine.some((m) => m.name === x.name) ? (
              <button type="button" aria-label={`احذف زر ${x.name}`} onClick={() => setMine((l) => l.filter((m) => m.name !== x.name))}>
                <X size={16} aria-hidden="true" />
              </button>
            ) : null}
          </span>
        ))}
        <button type="button" className="is-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'أقل' : 'مدن أخرى'}
          {open ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
        </button>
      </div>
      {open ? (
        <div
          className="a-city-add"
          onKeyDown={(e) => {
            // Enter here adds the button; it must not save the location.
            if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return
            e.preventDefault()
            addCity()
          }}
        >
          <TextField label="زر مدينة جديدة" value={name} maxLength={30} autoComplete="off" onChange={setName} error={nameError} hint="حرّك الخريطة إلى المدينة أولًا، ثم اكتب اسمها. يبقى الزر في هذا المتصفح." />
          <Btn icon={Plus} onClick={addCity}>
            أضف الزر
          </Btn>
        </div>
      ) : null}
      <div className={`a-map${error ? ' is-bad' : ''}`} ref={box} dir="ltr">
        <div
          ref={surface}
          className="a-map-view"
          tabIndex={0}
          role="application"
          aria-label="خريطة الشوارع. حرّكها بالأسهم، وكبّرها بعلامتي + و −، واضغط Enter لاختيار المكان في وسطها."
          onPointerDown={down}
          onPointerMove={moveTo}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={keys}
        >
          {size.w ? (
            <div key={turn} aria-hidden="true">
              {/* The wider map stays beneath while the closer one loads. */}
              <Tiles view={view} size={size} z={view.z - 3} />
              <Tiles view={view} size={size} z={view.z} onLoad={() => setFailed(false)} onError={() => setFailed(true)} />
            </div>
          ) : null}
          <span className="a-map-aim" aria-hidden="true" />
          {seen ? (
            <svg className={`a-map-pin${asked ? ' is-asked' : ''}`} style={{ left: at.x, top: at.y }} viewBox="0 0 44 54" aria-hidden="true">
              <path d="M22 53C22 53 41 33 41 20.500A19 19 0 0 0 3 20.500C3 33 22 53 22 53Z" />
              <circle cx="22" cy="20.500" r="7" />
            </svg>
          ) : null}
        </div>
        <div className="a-map-zoom">
          <button type="button" aria-label="كبّر الخريطة" disabled={view.z === CLOSE} onClick={() => zoom(1)}>
            <Plus size={20} aria-hidden="true" />
          </button>
          <button type="button" aria-label="صغّر الخريطة" disabled={view.z === FAR} onClick={() => zoom(-1)}>
            <Minus size={20} aria-hidden="true" />
          </button>
        </div>
        <a className="a-map-by" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">
          © OpenStreetMap
        </a>
        {failed ? (
          <div className="a-map-off" dir="rtl" role="status">
            لم تُحمّل الخريطة كاملة. تأكد من الإنترنت.
            <Btn
              small
              onClick={() => {
                setFailed(false)
                setTurn(turn + 1)
              }}
            >
              أعد المحاولة
            </Btn>
          </div>
        ) : null}
        {asked && seen ? (
          <div
            ref={confirm}
            className={`a-map-ask${at.y < ASK.above ? ' is-below' : ''}`}
            dir="rtl"
            role="group"
            aria-label="تأكيد المكان"
            style={{ left: askX, top: at.y, width: ASK.w, '--arrow': `${clamp(at.x - askX, -96, 96)}px` } as CSSProperties}
          >
            <p>{outside ? 'هذه النقطة خارج ليبيا.' : 'هل هذا هو المكان؟'}</p>
            {outside ? null : (
              <Btn
                tone="main"
                onClick={() => {
                  onChange(asked)
                  ask(undefined)
                  surface.current?.focus({ preventScroll: true })
                }}
              >
                ثبّت المكان هنا
              </Btn>
            )}
            <Btn
              small
              tone="quiet"
              onClick={() => {
                ask(undefined)
                surface.current?.focus({ preventScroll: true })
              }}
            >
              اختر مكانًا آخر
            </Btn>
          </div>
        ) : null}
      </div>
      {error ? (
        <p className="a-field-error" id={`${id}-e`}>
          {error}
        </p>
      ) : null}
      <div className="a-picker-state">
        <span role="status">
          {value && !asked ? (
            <>
              <Check size={18} strokeWidth={2.5} aria-hidden="true" />
              حُدد المكان
            </>
          ) : null}
        </span>
        {value && !asked && !seen ? (
          <Btn small onClick={() => setView({ ...value, z: 15 })}>
            اعرض العلامة
          </Btn>
        ) : null}
      </div>
    </div>
  )
}
