import { ArrowUp, Mail, MapPin, Phone } from 'lucide-react'
import type { Content } from '../content/types'
import { otherPages, PAGES_TITLE } from '../lib/pages'
import { Arrow } from './ui'

const YEAR = new Date().getFullYear()

const SOCIAL = [
  {
    key: 'facebook',
    name: { ar: 'فيسبوك', en: 'Facebook' },
    path: 'M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z',
  },
  {
    key: 'youtube',
    name: { ar: 'يوتيوب', en: 'YouTube' },
    path: 'M21.6 7.6a2.5 2.5 0 0 0-1.8-1.8C18.2 5.4 12 5.4 12 5.4s-6.2 0-7.8.4a2.5 2.5 0 0 0-1.8 1.8A26 26 0 0 0 2 12a26 26 0 0 0 .4 4.4 2.5 2.5 0 0 0 1.8 1.8c1.6.4 7.8.4 7.8.4s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.4zM10 15V9l5.2 3L10 15z',
  },
  {
    key: 'x',
    name: { ar: 'إكس', en: 'X' },
    path: 'M17.2 4h2.9l-6.4 7.3L21.2 20h-5.9l-4.6-6-5.3 6H2.5l6.8-7.8L2.1 4h6l4.2 5.5L17.2 4zm-1 14.3h1.6L7.3 5.6H5.5l10.7 12.7z',
  },
] as const

function Out({ href, label, note }: { href: string; label: string; note: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {label}
      <span className="sr-only"> ({note})</span>
    </a>
  )
}

export default function Footer({ t, inert }: { t: Content; inert?: boolean }) {
  const c = t.contact
  const links = t.footerNav ?? t.nav.filter((n) => n.id !== 'contact')
  const pages = otherPages(t, links)
  // The page for messages and complaints; without a server there is none, and email takes its place.
  const form = t.pages?.find((p) => p.id === 'contact')?.href
  return (
    <footer id="contact" className="site-footer" aria-labelledby="contact-title" inert={inert}>
      <div className="shell">
        <p className="footer-kicker">{c.kicker}</p>
        <a
          className="footer-big"
          // On that page already the address stays the same, so the visitor is taken up to the form.
          onClick={(e) => e.currentTarget.href === window.location.href.split('?')[0] && window.scrollTo({ top: 0 })}
          href={form ?? (c.email ? `mailto:${c.email}` : c.phone ? c.phoneHref : undefined)}
        >
          <span id="contact-title">{c.big}</span>
          <span className="footer-big-circle" aria-hidden="true">
            <Arrow dir={t.dir} size={40} />
          </span>
        </a>

        <div className={`footer-grid${pages.length ? ' has-pages' : ''}`}>
          <div className="footer-primary">
            {c.email ? (
              <a className="footer-email" href={`mailto:${c.email}`} translate="no">
                {c.email}
              </a>
            ) : null}
            <p className="footer-note">{c.followNote}</p>
          </div>

          <nav className="footer-col" aria-labelledby="footer-page">
            <h2 id="footer-page">{c.pageCol}</h2>
            <ul>
              {links.map((n) => (
                <li key={n.id}>
                  <a href={n.href ?? `#${n.id}`}>{n.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          {pages.length ? (
            <nav className="footer-col" aria-labelledby="footer-pages">
              <h2 id="footer-pages">{PAGES_TITLE[t.locale]}</h2>
              <ul>
                {pages.map((p) => (
                  <li key={p.id}>
                    <a href={p.href}>{p.label}</a>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}

          <div className="footer-col">
            <h2>{c.contactCol}</h2>
            <ul>
              {c.phone ? (
                <li>
                  <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span className="sr-only">{c.phoneLabel}: </span>
                  <a href={c.phoneHref} dir="ltr">
                    {c.phone}
                  </a>
                </li>
              ) : null}
              {c.email ? (
                <li>
                  <Mail size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span className="sr-only">{c.emailLabel}: </span>
                  <a href={`mailto:${c.email}`}>{c.email}</a>
                </li>
              ) : null}
              {c.address ? (
                <li>
                  <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span className="sr-only">{c.addressLabel}: </span>
                  {c.mapHref ? <Out href={c.mapHref} label={c.address} note={t.ui.external} /> : <span>{c.address}</span>}
                </li>
              ) : null}
              {SOCIAL.map(({ key, name, path }) => {
                const href = c[key]
                return href ? (
                  <li key={key}>
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                      <path d={path} />
                    </svg>
                    <Out href={href} label={key === 'facebook' ? c.facebookLabel : name[t.locale]} note={t.ui.external} />
                  </li>
                ) : null
              })}
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <p>
            © {YEAR} <span translate="no">{t.brand.full}</span>. {c.rights}
          </p>
          <a href="#home" className="back-top">
            {t.ui.backToTop}
            <ArrowUp size={16} strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  )
}
