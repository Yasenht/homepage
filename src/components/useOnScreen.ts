import { useEffect, useRef } from 'react'

/** For drawings that move: `is-seen` stays from the first good look, `is-resting` pauses them off screen. */
export function useOnScreen<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        el.classList.toggle('is-resting', !e.isIntersecting)
        if (e.intersectionRatio >= 0.3) el.classList.add('is-seen')
      },
      { threshold: [0, 0.3] },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return ref
}
