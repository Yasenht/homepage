import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { dotsInside, projection, spread, type Point } from './geo'
import { useMedia } from './useMedia'
import { useSay } from '../cms/lang'
import type { Branch } from '../cms/types'

const GLOW = 80
const TRAVEL = 400
export const LOGO = '/brand/logo-mark-160.png'
/** The card floats over the corner of the map up to here, measured from its left edge. */
const CARD_EDGE = 290

type Rgb = [number, number, number]

const easeInOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2)

function readColor(ctx: CanvasRenderingContext2D, el: Element, name: string): Rgb {
  ctx.fillStyle = getComputedStyle(el).getPropertyValue(name).trim()
  const n = parseInt(String(ctx.fillStyle).slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}

function paint(canvas: HTMLCanvasElement, size: { w: number; h: number }, dots: Point[], glow: Point) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const base = readColor(ctx, canvas, '--br-dot')
  const lit = readColor(ctx, canvas, '--br-primary')
  const ratio = window.devicePixelRatio || 1
  const [pw, ph] = [Math.round(size.w * ratio), Math.round(size.h * ratio)]
  if (canvas.width !== pw || canvas.height !== ph) [canvas.width, canvas.height] = [pw, ph]
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, size.w, size.h)

  const near: [Point, number][] = []
  ctx.fillStyle = `rgb(${base.join(' ')})`
  ctx.beginPath()
  for (const p of dots) {
    const d = Math.hypot(p.x - glow.x, p.y - glow.y)
    if (d < GLOW) near.push([p, d])
    else {
      ctx.moveTo(p.x + 1, p.y)
      ctx.arc(p.x, p.y, 1, 0, Math.PI * 2)
    }
  }
  ctx.fill()
  for (const [p, d] of near) {
    const k = (1 + Math.cos((Math.PI * d) / GLOW)) / 2
    ctx.fillStyle = `rgb(${base.map((c, i) => Math.round(c + (lit[i] - c) * k)).join(' ')})`
    ctx.beginPath()
    ctx.arc(p.x, p.y, 1 + 1.2 * k, 0, Math.PI * 2)
    ctx.fill()
  }
}

export default function BranchMap({
  branches,
  selectedId,
  onSelect,
  logo = LOGO,
  small,
  children,
}: {
  branches: Branch[]
  selectedId: string
  /** Without it the markers only show places. */
  onSelect?: (id: string) => void
  logo?: string
  /** Keeps the small markers on wide screens too. */
  small?: boolean
  /** The card over the corner. */
  children?: ReactNode
}) {
  const say = useSay()
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const glow = useRef<Point>(undefined)
  const drawn = useRef<Point[]>(undefined)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const wide = useMedia('(min-width: 1024px)') && !small
  const still = useMedia('(prefers-reduced-motion: reduce)')

  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Point-in-polygon runs once per size, never per frame.
  const { dots, homes } = useMemo(() => {
    const project = projection(size.w, size.h, wide ? 24 : 14)
    return { dots: size.w ? dotsInside(size.w, size.h, project) : [], homes: branches.map((b) => project(b.lat, b.lng)) }
  }, [size, wide, branches])

  const index = branches.findIndex((b) => b.id === selectedId)
  const places = useMemo(() => spread(homes, index, wide ? 28 : 20, branches[index].name.length * 6.5 + 22), [homes, index, wide, branches])

  // The card starts below every marker it would otherwise cover, such as one in Ghat.
  const low = homes.filter((p) => p.x < CARD_EDGE).map((p) => p.y + 62)
  const cardTop = Math.max(size.h - 224, ...low)

  useEffect(() => {
    const el = canvas.current
    if (!el || !size.w) return
    const to = homes[index]
    const from = glow.current
    const draw = (p: Point) => {
      glow.current = p
      paint(el, size, dots, p)
    }
    let frame = 0
    // A new size redraws in place; only a new choice travels.
    if (!from || still || drawn.current !== dots) draw(to)
    else {
      const start = performance.now()
      const step = (now: number) => {
        const k = Math.min(1, Math.max(0, (now - start) / TRAVEL))
        const e = easeInOut(k)
        draw({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e })
        if (k < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }
    drawn.current = dots
    const theme = new MutationObserver(() => paint(el, size, dots, glow.current ?? to))
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => {
      cancelAnimationFrame(frame)
      theme.disconnect()
    }
  }, [dots, homes, index, size, still])

  return (
    <div className="br-stage" style={{ '--card-top': `${cardTop}px` } as CSSProperties}>
    <div className="br-map" ref={box}>
      <canvas ref={canvas} role="img" aria-label={say('خريطة ليبيا منقّطة تبيّن مواقع خدماتنا', 'Dotted map of Libya showing our service locations')} />
      {size.w
        ? branches.map((b, i) => (
            <button
              key={b.id}
              type="button"
              className={`br-marker${i === index ? ' is-selected' : ''}`}
              style={{ '--x': `${places[i].x}px`, '--y': `${places[i].y}px` } as CSSProperties}
              aria-label={b.isMain ? say(`${b.name}، الموقع الرئيسي`, `${b.name}, main location`) : b.name}
              aria-pressed={onSelect && i === index}
              disabled={!onSelect}
              onClick={() => onSelect?.(b.id)}
            >
              <span className="br-ring" />
              <span className="br-dot" />
              <span className="br-disc">
                <img src={logo} alt="" width="36" height="36" />
              </span>
              <span className="br-pill">{b.name}</span>
            </button>
          ))
        : null}
    </div>
    {children}
    </div>
  )
}
