import { useCallback, useSyncExternalStore } from 'react'

export function useMedia(query: string) {
  const subscribe = useCallback(
    (done: () => void) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', done)
      return () => m.removeEventListener('change', done)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}
