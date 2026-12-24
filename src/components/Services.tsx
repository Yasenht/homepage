import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { Content } from '../content/types'
import { Accented, Arrow, Eyebrow } from './ui'

export default function Services({ t, n = 2 }: { t: Content; n?: number }) {
  const s = t.services
  const [open, setOpen] = useState(0)

  return (
    <section id="services" className="section services" aria-labelledby="services-title">
      <div className="shell">
        <div className="section-head">
          <div>
            <Eyebrow n={n}>{s.label}</Eyebrow>
            <h2 id="services-title" className="h2">
              <Accented before={s.titleBefore} accent={s.titleAccent} after={s.titleAfter} />
            </h2>
          </div>
          <p className="section-intro">{s.intro}</p>
        </div>

        <ul className="accordion">
          {s.items.map((item, i) => {
            const isOpen = open === i
            const id = `service-${i}`
            if (item.href)
              return (
                <li key={item.href} className="acc-row is-link">
                  <h3>
                    <a className="acc-trigger" href={item.href}>
                      <span className="acc-num" aria-hidden="true">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="acc-title">{item.title}</span>
                      <span className="icon-circle" aria-hidden="true">
                        <Arrow dir={t.dir} />
                      </span>
                    </a>
                  </h3>
                  {item.body ? <p>{item.body}</p> : null}
                </li>
              )
            return (
              <li key={item.title} className={`acc-row${isOpen ? ' is-open' : ''}`}>
                <h3>
                  <button
                    type="button"
                    className="acc-trigger"
                    aria-expanded={isOpen}
                    aria-controls={`${id}-panel`}
                    id={`${id}-btn`}
                    onClick={() => setOpen(isOpen ? -1 : i)}
                  >
                    <span className="acc-num" aria-hidden="true">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="acc-title">{item.title}</span>
                    <span className="icon-circle" aria-hidden="true">
                      <Plus size={20} strokeWidth={1.5} />
                    </span>
                  </button>
                </h3>
                <div className="acc-panel" id={`${id}-panel`} role="region" aria-labelledby={`${id}-btn`} inert={!isOpen}>
                  <div className="acc-panel-inner">
                    <p>{item.body}</p>
                    <ul className="tags">
                      {item.tags.map((tag) => (
                        <li key={tag} className="tag">
                          {tag}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
