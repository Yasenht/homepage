import type { CSSProperties } from 'react'
import type { Content } from '../content/types'
import { Accented, Eyebrow } from './ui'

export default function Process({ t, n = 4 }: { t: Content; n?: number }) {
  const s = t.process
  return (
    <section id="process" className="section process" aria-labelledby="process-title">
      <div className="shell process-grid">
        <div className="process-head">
          <Eyebrow n={n}>{s.label}</Eyebrow>
          <h2 id="process-title" className="h2">
            <Accented before={s.titleBefore} accent={s.titleAccent} after={s.titleAfter} />
          </h2>
          <p className="section-intro">{s.intro}</p>
        </div>
        <ol className="process-stack">
          {s.steps.map((step, i) => (
            <li key={step.title} className={`process-card step-${i + 1}`} style={{ '--i': i } as CSSProperties}>
              <span className="process-num" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
              <p className="process-example">{step.example}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
