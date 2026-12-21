import { ArrowUp, Mail, MapPin, Phone } from 'lucide-react'
import type { Content } from '../content/types'
import { Arrow } from './ui'

const YEAR = new Date().getFullYear()

function FacebookIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z" />
    </svg>
  )
}

export default function Footer({ t, inert }: { t: Content; inert?: boolean }) {
  const c = t.contact
  return (
    <footer id="contact" className="site-footer" aria-labelledby="contact-title" inert={inert}>
      <div className="shell">
        <p className="footer-kicker">{c.kicker}</p>
        <a className="footer-big" href={`mailto:${c.email}`}>
          <span id="contact-title">{c.big}</span>
          <span className="footer-big-circle" aria-hidden="true">
            <Arrow dir={t.dir} size={40} />
          </span>
        </a>

        <div className="footer-grid">
          <div className="footer-primary">
            <a className="footer-email" href={`mailto:${c.email}`} translate="no">
              {c.email}
            </a>
            <p className="footer-note">{c.followNote}</p>
          </div>

          <nav className="footer-col" aria-labelledby="footer-page">
            <h2 id="footer-page">{c.pageCol}</h2>
            <ul>
              {t.nav
                .filter((n) => n.id !== 'contact')
                .map((n) => (
                  <li key={n.id}>
                    <a href={`#${n.id}`}>{n.label}</a>
                  </li>
                ))}
            </ul>
          </nav>

          <div className="footer-col">
            <h2>{c.contactCol}</h2>
            <ul>
              <li>
                <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
                <span className="sr-only">{c.phoneLabel}: </span>
                <a href={c.phoneHref} dir="ltr">
                  {c.phone}
                </a>
              </li>
              <li>
                <Mail size={16} strokeWidth={1.75} aria-hidden="true" />
                <span className="sr-only">{c.emailLabel}: </span>
                <a href={`mailto:${c.email}`}>{c.email}</a>
              </li>
              <li>
                <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
                <span className="sr-only">{c.addressLabel}: </span>
                <span>{c.address}</span>
              </li>
              <li>
                <FacebookIcon />
                <a href={c.facebook} target="_blank" rel="noopener noreferrer">
                  {c.facebookLabel}
                  <span className="sr-only"> ({t.ui.external})</span>
                </a>
              </li>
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
