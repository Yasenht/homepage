import type { CSSProperties } from 'react'
import type { HomeSection } from '../cms/types'
import { useOnScreen } from '../components/useOnScreen'

/** The agency's figures, with water rising in the digits. The level is decoration: it measures nothing. */
export function Stats({ entries }: { entries: HomeSection['entries'] }) {
  const ref = useOnScreen<HTMLDListElement>()
  // One size for all, small enough for the longest.
  const length = Math.max(3, ...entries.map((e) => e.title.length))
  return (
    <dl ref={ref} className="pg-stats" style={{ '--length': length } as CSSProperties}>
      {entries.map((e) => (
        <div key={e.id}>
          <dt>{e.body}</dt>
          <dd>
            {/* Without Arabic words the sign stays before the number: +300. */}
            <span className="pg-stats-n" data-text={e.title} dir={/[\u0600-\u06ff]/.test(e.title) ? 'rtl' : 'ltr'}>
              {e.title}
            </span>
          </dd>
          {e.extra ? <dd className="pg-stats-src">{e.extra}</dd> : null}
        </div>
      ))}
    </dl>
  )
}
