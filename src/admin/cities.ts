import { useCallback, useState } from 'react'

export interface City {
  name: string
  lat: number
  lng: number
}

/** Buttons above the map of a location. The first four show before the list is opened. */
export const CITIES: City[] = [
  { name: 'طرابلس', lat: 32.8872, lng: 13.1913 },
  { name: 'مصراتة', lat: 32.3745, lng: 15.0905 },
  { name: 'بنغازي', lat: 32.12, lng: 20.0812 },
  { name: 'سبها', lat: 27.0364, lng: 14.429 },
  { name: 'الزاوية', lat: 32.7596, lng: 12.7355 },
  { name: 'زوارة', lat: 32.9327, lng: 12.0806 },
  { name: 'غريان', lat: 32.1715, lng: 13.0211 },
  { name: 'ترهونة', lat: 32.4345, lng: 13.635 },
  { name: 'الخمس', lat: 32.6521, lng: 14.268 },
  { name: 'زليتن', lat: 32.4675, lng: 14.5656 },
  { name: 'بني وليد', lat: 31.7599, lng: 14.0173 },
  { name: 'نالوت', lat: 31.8637, lng: 10.9827 },
  { name: 'غدامس', lat: 30.1258, lng: 9.4901 },
  { name: 'سرت', lat: 31.2059, lng: 16.5836 },
  { name: 'هون', lat: 29.1245, lng: 15.9402 },
  { name: 'أجدابيا', lat: 30.7549, lng: 20.2233 },
  { name: 'المرج', lat: 32.4853, lng: 20.8327 },
  { name: 'البيضاء', lat: 32.7609, lng: 21.7577 },
  { name: 'درنة', lat: 32.7593, lng: 22.6383 },
  { name: 'طبرق', lat: 32.0773, lng: 23.9599 },
  { name: 'الكفرة', lat: 24.1989, lng: 23.2908 },
  { name: 'أوباري', lat: 26.5909, lng: 12.7695 },
  { name: 'مرزق', lat: 25.914, lng: 13.9197 },
  { name: 'غات', lat: 24.9626, lng: 10.1797 },
]

const KEY = 'jehaz-map-cities'

function read(): City[] {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(x) ? x.filter((c) => typeof c?.name === 'string' && Number.isFinite(c.lat) && Number.isFinite(c.lng)) : []
  } catch {
    return []
  }
}

/** Buttons someone added, kept in this browser: the API has no place for them. */
export function useMyCities() {
  const [list, setList] = useState(read)
  /** Returns false when the browser does not allow keeping anything. */
  const change = useCallback((fn: (l: City[]) => City[]) => {
    const next = fn(read())
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      return false
    }
    setList(next)
    return true
  }, [])
  return [list, change] as const
}
