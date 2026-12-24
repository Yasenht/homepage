import { useEffect, useRef, useState } from 'react'
import { MapPin } from 'lucide-react'
import type { Content, Project } from '../content/types'
import { Accented, Arrow, Eyebrow } from './ui'
import { formatDate } from '../lib/format'

const PIN_QUERY = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)'

/** Desktop: vertical scroll drives the card track sideways while the track stays pinned. */
function usePinnedTrack(dir: 'rtl' | 'ltr') {
  const pinRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLUListElement>(null)
  const [pinned, setPinned] = useState(() => window.matchMedia(PIN_QUERY).matches)

  useEffect(() => {
    const mq = window.matchMedia(PIN_QUERY)
    const onChange = () => setPinned(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const pin = pinRef.current
    const track = trackRef.current
    if (!pin || !track) return
    if (!pinned) {
      pin.style.height = ''
      track.style.transform = ''
      return
    }
    let dist = 0
    let frame = 0
    const sign = dir === 'rtl' ? 1 : -1

    const measure = () => {
      dist = Math.max(0, track.scrollWidth - track.clientWidth)
      pin.style.height = `${window.innerHeight + dist}px`
      update()
    }
    const progress = () => {
      const top = pin.getBoundingClientRect().top
      return dist ? Math.min(1, Math.max(0, -top / dist)) : 0
    }
    const update = () => {
      frame = 0
      track.style.transform = `translate3d(${sign * progress() * dist}px, 0, 0)`
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    // Keyboard users: bring a focused card into view by scrolling the page to its spot on the track.
    const onFocus = (e: FocusEvent) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>('.project-card')
      if (!card || !dist) return
      const offset = dir === 'rtl' ? track.clientWidth - (card.offsetLeft + card.offsetWidth) : card.offsetLeft
      const p = Math.min(1, Math.max(0, offset / dist))
      const pinTop = pin.getBoundingClientRect().top + window.scrollY
      window.scrollTo({ top: pinTop + p * dist, behavior: 'instant' as ScrollBehavior })
      update()
    }

    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure)
    track.addEventListener('focusin', onFocus)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
      track.removeEventListener('focusin', onFocus)
    }
  }, [pinned, dir])

  return { pinRef, trackRef, pinned }
}

function ProjectCard({ p, t, index }: { p: Project; t: Content; index: number }) {
  const away = p.source.startsWith('http')
  return (
    <li className="project-card">
      <article aria-labelledby={`project-${p.id}`}>
        <div className="project-top">
          {p.kind ? <span className="tag tag-dark">{p.kind}</span> : null}
          <time dateTime={p.date}>{formatDate(p.date, t.locale)}</time>
          <span className="project-index" aria-hidden="true">
            {String(index + 1).padStart(2, '0')}
          </span>
        </div>
        <h3 id={`project-${p.id}`} className="project-title">
          {p.title}
        </h3>
        {p.place ? (
          <p className="project-place">
            <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
            {p.place}
          </p>
        ) : null}
        <p className="project-summary">{p.summary}</p>

        {p.photos ? (
          <ul className="project-photos">
            {p.photos.map((ph) => (
              <li key={ph.src}>
                <img src={ph.src} alt={ph.alt} loading="lazy" width="266" height="282" />
              </li>
            ))}
          </ul>
        ) : null}

        {p.sites ? (
          <div className="project-sites">
            <p className="project-sites-label">{p.sitesLabel}</p>
            <ol>
              {p.sites.map((s) => (
                <li key={s.name}>
                  <span>{s.name}</span>
                  {s.code ? (
                    <bdi className="well-code" dir="rtl" translate="no">
                      {s.code}
                    </bdi>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        <a className="project-link" href={p.source} {...(away ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          <span>{p.sourceLabel}</span>
          {away ? <span className="sr-only"> ({t.ui.external})</span> : null}
          <span className="icon-circle icon-circle-sm">
            <Arrow dir={t.dir} size={16} />
          </span>
        </a>
      </article>
    </li>
  )
}

export default function Projects({ t, n = 3 }: { t: Content; n?: number }) {
  const s = t.projects
  const { pinRef, trackRef, pinned } = usePinnedTrack(t.dir)

  return (
    <section id="projects" className="section projects" aria-labelledby="projects-title">
      <div className="shell">
        <div className="section-head">
          <div>
            <Eyebrow n={n}>{s.label}</Eyebrow>
            <h2 id="projects-title" className="h2">
              <Accented before={s.titleBefore} accent={s.titleAccent} after={s.titleAfter} />
            </h2>
          </div>
          <p className="section-intro">{s.intro}</p>
        </div>
      </div>

      <div ref={pinRef} className={`projects-pin${pinned ? ' is-pinned' : ''}`}>
        <div className="projects-sticky">
          <div className="shell">
            <ul ref={trackRef} className="projects-track" aria-label={s.label} tabIndex={pinned ? undefined : 0}>
              {s.items.map((p, i) => (
                <ProjectCard key={p.id} p={p} t={t} index={i} />
              ))}
            </ul>
            {!pinned ? <p className="swipe-hint">{t.ui.swipeHint}</p> : null}
          </div>
        </div>
      </div>
      {s.more ? (
        <p className="shell projects-more">
          <a href={s.more.href}>{s.more.label}</a>
        </p>
      ) : null}
    </section>
  )
}
