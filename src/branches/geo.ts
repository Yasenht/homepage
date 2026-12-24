import libya from './libya.geo.json'
import type { Branch, Lang } from '../cms/types'

export interface Point {
  x: number
  y: number
}

const RING = libya.geometry.coordinates[0]
const LNG = RING.map((p) => p[0])
const LAT = RING.map((p) => p[1])
const [west, east, south, north] = [Math.min(...LNG), Math.max(...LNG), Math.min(...LAT), Math.max(...LAT)]
/** A degree of longitude is shorter than one of latitude by this much at the middle of the country. */
const SQUEEZE = Math.cos((((south + north) / 2) * Math.PI) / 180)

/** The one projection of the map: dots and markers both use it. */
export function projection(w: number, h: number, pad: number) {
  const scale = Math.min((w - pad * 2) / ((east - west) * SQUEEZE), (h - pad * 2) / (north - south))
  const left = (w - (east - west) * SQUEEZE * scale) / 2
  const top = (h - (north - south) * scale) / 2
  return (lat: number, lng: number): Point => ({ x: left + (lng - west) * SQUEEZE * scale, y: top + (north - lat) * scale })
}

function inside(p: Point, ring: Point[]) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]
    const b = ring[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

export function dotsInside(w: number, h: number, project: ReturnType<typeof projection>, gap = 7) {
  const ring = RING.map(([lng, lat]) => project(lat, lng))
  const dots: Point[] = []
  for (let y = gap / 2; y < h; y += gap) for (let x = gap / 2; x < w; x += gap) if (inside({ x, y }, ring)) dots.push({ x, y })
  return dots
}

const DOT_GAP = 24
const PILL_H = 22

/** Moves markers apart where they would cover each other. The selected one keeps its true place. */
export function spread(homes: Point[], selected: number, radius: number, pillWidth: number): Point[] {
  const pts = homes.map((p) => ({ ...p }))
  const s = pts[selected]
  for (let round = 0; round < 80; round++) {
    let moved = false
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i]
        const b = pts[j]
        const fixed = i === selected || j === selected
        const need = fixed ? radius + 12 : DOT_GAP
        let dx = b.x - a.x
        let dy = b.y - a.y
        let d = Math.hypot(dx, dy)
        if (d >= need - 0.1) continue
        if (d < 0.01) [dx, dy, d] = [Math.cos(j), Math.sin(j), 1]
        const push = (need - Math.min(d, need)) / d || need
        const [ka, kb] = i === selected ? [0, 1] : j === selected ? [1, 0] : [0.5, 0.5]
        a.x -= dx * push * ka
        a.y -= dy * push * ka
        b.x += dx * push * kb
        b.y += dy * push * kb
        moved = true
      }
    // The name under the selected marker must not cover a neighbour either.
    const halfW = pillWidth / 2 + 10
    const top = s.y + radius
    const bottom = top + PILL_H + 14
    pts.forEach((p, i) => {
      if (i === selected || p.y <= top || p.y >= bottom - 0.1 || Math.abs(p.x - s.x) >= halfW - 0.1) return
      const side = halfW - Math.abs(p.x - s.x)
      if (side < bottom - p.y) p.x += p.x < s.x ? -side : side
      else p.y = bottom
      moved = true
    })
    if (!moved) break
  }
  return pts
}

const rad = (deg: number) => (deg * Math.PI) / 180

/** Haversine distance in kilometres. */
export function distance(aLat: number, aLng: number, bLat: number, bLng: number) {
  const h = Math.sin(rad(bLat - aLat) / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

export function nearest(branches: Branch[], lat: number, lng: number) {
  return branches.map((branch) => ({ branch, km: distance(lat, lng, branch.lat, branch.lng) })).sort((a, b) => a.km - b.km)[0]
}

export function countLabel(n: number, lang: Lang) {
  if (lang === 'en') return n === 1 ? '1 location in Libya' : `${n} locations across Libya`
  const r = n % 100
  const noun = n === 1 ? 'موقع واحد' : n === 2 ? 'موقعان' : r >= 3 && r <= 10 ? `${n} مواقع` : r >= 11 ? `${n} موقعًا` : `${n} موقع`
  return `${noun} في أنحاء ليبيا`
}
