import { useEffect, useRef } from 'react'
import type { Content } from '../content/types'
import { Eyebrow } from './ui'

/** Scroll-linked word fill: each word moves from faint to full ink as the paragraph crosses the viewport. */
function useWordReveal() {
  const ref = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const words = Array.from(el.querySelectorAll<HTMLSpanElement>('.w'))
    el.classList.add('is-revealing')
    let frame = 0
    const update = () => {
      frame = 0
      const r = el.getBoundingClientRect()
      const vh = window.innerHeight
      // 0 when the paragraph top reaches 85% of the viewport, 1 when its bottom reaches 45%.
      const start = vh * 0.85
      const end = vh * 0.45
      const total = r.height + (start - end)
      const p = Math.min(1, Math.max(0, (start - r.top) / total))
      const lit = p * words.length
      words.forEach((w, i) => w.style.setProperty('--fill', String(Math.min(1, Math.max(0, lit - i)))))
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])
  return ref
}

export default function About({ t, n = 1 }: { t: Content; n?: number }) {
  const a = t.about
  const ref = useWordReveal()
  const words = a.statement.split(' ')
  const clean = (w: string) => w.replace(/[.,،]/g, '')
  const accentAt = words.map(clean).lastIndexOf(a.accentWord)

  return (
    <section id="about" className="section about" aria-labelledby="about-title">
      <div className="shell">
        <h2 id="about-title" className="sr-only">
          {a.label}
        </h2>
        <div aria-hidden="true">
          <Eyebrow n={n}>{a.label}</Eyebrow>
        </div>
        <p ref={ref} className="manifesto">
          {words.map((w, i) => (
            <span key={i} className={`w${i === accentAt ? ' w-accent' : ''}`}>
              {w}{' '}
            </span>
          ))}
        </p>
        <ul className="about-cells">
          {a.cells.map((c) => (
            <li key={c.title}>
              <h3>{c.title}</h3>
              <p>{c.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
