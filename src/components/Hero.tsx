import { MapPin } from 'lucide-react'
import type { Content } from '../content/types'
import { Accented, PillLink } from './ui'

export default function Hero({ t }: { t: Content }) {
  const h = t.hero
  return (
    <section id="home" className="hero" aria-labelledby="hero-title">
      <div className="hero-glow" aria-hidden="true" />
      <div className="shell hero-grid">
        <div className="hero-copy">
          <h1 id="hero-title" className="hero-title">
            <Accented before={h.titleBefore} accent={h.titleAccent} after={h.titleAfter} />
          </h1>
          <p className="hero-lead">{h.lead}</p>
          <div className="hero-actions">
            <PillLink href={h.primaryHref ?? '#projects'} dir={t.dir}>
              {h.primary}
            </PillLink>
            <a className="text-link" href={h.secondaryHref ?? '#contact'}>
              {h.secondary}
            </a>
          </div>
          <div className="hero-places">
            <p className="hero-places-label">{h.placesLabel}</p>
            <ul>
              {h.places.map((p) => (
                <li key={p}>
                  <MapPin size={15} strokeWidth={1.75} aria-hidden="true" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="hero-media">
          <figure className="hero-photo hero-photo-worker">
            <img src={h.photoSrcs?.worker ?? '/images/worker.jpg'} alt={h.photoAlts.worker} width="250" height="560" fetchPriority="high" />
          </figure>
          <figure className="hero-photo hero-photo-water">
            <img src={h.photoSrcs?.water ?? '/images/water-pipe.jpg'} alt={h.photoAlts.water} width="160" height="170" />
          </figure>
          <figure className="hero-photo hero-photo-rig">
            <img src={h.photoSrcs?.rig ?? '/images/rig-mountain.jpg'} alt={h.photoAlts.rig} width="230" height="170" />
          </figure>
          <img className="hero-mark" src="/brand/logo-mark.png" alt="" width="346" height="345" aria-hidden="true" />
        </div>
      </div>
    </section>
  )
}
