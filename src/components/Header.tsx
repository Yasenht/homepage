import { useEffect, useState } from 'react'
import { Globe, Menu as MenuIcon, Moon, Sun, X } from 'lucide-react'
import type { Content } from '../content/types'

function useScrolled(threshold = 24) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [threshold])
  return scrolled
}

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const toggle = () => {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle('dark', next)
    // Keep the browser chrome in step with the chosen theme, not only the OS one.
    document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((m) => m.setAttribute('content', next ? '#061525' : '#F4F8FB'))
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light')
    } catch {
      /* storage blocked: theme still applies for this visit */
    }
  }
  return { dark, toggle }
}

export function Brand({ t }: { t: Content }) {
  return (
    <a className="brand" href={t.homeHref ?? '#home'} aria-label={t.brand.full}>
      <img src={t.brand.logo || '/brand/logo-mark-160.png'} alt="" width="44" height="44" />
      <span className="brand-text" aria-hidden="true" translate="no">
        <span>{t.brand.line1}</span>
        {t.brand.line2 ? <span>{t.brand.line2}</span> : null}
      </span>
    </a>
  )
}

export default function Header({
  t,
  menuOpen,
  onToggleMenu,
}: {
  t: Content
  menuOpen: boolean
  onToggleMenu: () => void
}) {
  const scrolled = useScrolled()
  const { dark, toggle } = useTheme()

  return (
    <header className={`site-header${scrolled ? ' is-scrolled' : ''}${menuOpen ? ' menu-open' : ''}`}>
      <div className="shell header-row">
        <Brand t={t} />

        <nav className="header-nav" aria-label={t.ui.menu}>
          <ul>
            {t.nav.map((item) => (
              <li key={item.id}>
                <a href={item.href ?? `#${item.id}`}>{item.label}</a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="header-actions">
          {t.ui.switchLangHref ? (
            <a className="lang-pill" href={t.ui.switchLangHref} hrefLang={t.ui.switchLangCode} lang={t.ui.switchLangCode}>
              <Globe size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.ui.switchLang}</span>
            </a>
          ) : null}
          <button
            type="button"
            className="icon-btn"
            onClick={toggle}
            aria-label={dark ? t.ui.themeToLight : t.ui.themeToDark}
          >
            {dark ? <Sun size={18} strokeWidth={1.75} aria-hidden="true" /> : <Moon size={18} strokeWidth={1.75} aria-hidden="true" />}
          </button>
          <a className="header-cta" href={t.ui.headerCtaHref ?? '#projects'} tabIndex={scrolled ? 0 : -1} aria-hidden={!scrolled}>
            <span className="dot" aria-hidden="true" />
            {t.ui.headerCta}
          </a>
          <button
            type="button"
            className="menu-btn"
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            onClick={onToggleMenu}
          >
            <span>{menuOpen ? t.ui.close : t.ui.menu}</span>
            {menuOpen ? <X size={18} aria-hidden="true" /> : <MenuIcon size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  )
}
