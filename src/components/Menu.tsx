import { useEffect, useRef, type CSSProperties } from 'react'
import type { Content } from '../content/types'
import { otherPages, PAGES_TITLE } from '../lib/pages'

export default function Menu({ t, open, onClose }: { t: Content; open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const pages = otherPages(t, t.nav)

  useEffect(() => {
    if (!open) return
    const root = ref.current
    const opener = document.querySelector<HTMLButtonElement>('.menu-btn')
    document.body.style.overflow = 'hidden'
    root?.querySelector<HTMLAnchorElement>('a')?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key !== 'Tab' || !root) return
      // Trap focus between the menu links and the header's close button.
      const items = [opener, ...root.querySelectorAll<HTMLElement>('a')].filter(Boolean) as HTMLElement[]
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
      opener?.focus()
    }
  }, [open, onClose])

  return (
    <div id="site-menu" ref={ref} className={`menu-overlay${open ? ' is-open' : ''}`} hidden={!open}>
      <div className="shell menu-inner">
        <nav aria-label={t.ui.menu}>
          <ol className="menu-list">
            {t.nav.map((item, i) => (
              <li key={item.id} style={{ '--i': i } as CSSProperties}>
                <a href={item.href ?? `#${item.id}`} onClick={onClose}>
                  <span className="menu-num" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="menu-label">{item.label}</span>
                  <span className="menu-hint">{item.hint}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
        {pages.length ? (
          <nav className="menu-pages" aria-labelledby="menu-pages">
            <h2 id="menu-pages">{PAGES_TITLE[t.locale]}</h2>
            <ul>
              {pages.map((p) => (
                <li key={p.id}>
                  <a href={p.href} onClick={onClose}>
                    {p.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        <div className="menu-foot">
          {t.contact.email ? <a href={`mailto:${t.contact.email}`}>{t.contact.email}</a> : null}
          {t.contact.phone ? (
            <a href={t.contact.phoneHref} dir="ltr">
              {t.contact.phone}
            </a>
          ) : null}
          {t.contact.facebook ? (
            <a href={t.contact.facebook} target="_blank" rel="noopener noreferrer">
              {t.contact.facebookLabel}
              <span className="sr-only"> ({t.ui.external})</span>
            </a>
          ) : null}
        </div>
      </div>
    </div>
  )
}
