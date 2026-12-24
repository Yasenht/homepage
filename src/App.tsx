import { Fragment, useCallback, useState, type ReactNode } from 'react'
import type { Content } from './content/types'
import Header from './components/Header'
import Menu from './components/Menu'
import Hero from './components/Hero'
import About from './components/About'
import Services from './components/Services'
import Projects from './components/Projects'
import Process from './components/Process'
import Footer from './components/Footer'

const SECTIONS = { about: About, services: Services, projects: Projects, process: Process }
const DEFAULT_ORDER = Object.keys(SECTIONS)

/** `order` and `extra` come from the CMS; without them the page is the original static homepage. */
export default function App({
  t,
  order = DEFAULT_ORDER,
  extra = {},
  after,
}: {
  t: Content
  order?: string[]
  extra?: Record<string, (n: number) => ReactNode>
  /** A last section below the ordered ones. */
  after?: (n: number) => ReactNode
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = useCallback(() => setMenuOpen(false), [])

  return (
    <>
      <a className="skip-link" href="#main">
        {t.skip}
      </a>
      <Header t={t} menuOpen={menuOpen} onToggleMenu={() => setMenuOpen((o) => !o)} />
      <Menu t={t} open={menuOpen} onClose={closeMenu} />
      <main id="main" tabIndex={-1} inert={menuOpen}>
        <Hero t={t} />
        {order.map((id, i) => {
          const Section = SECTIONS[id as keyof typeof SECTIONS]
          return <Fragment key={id}>{Section ? <Section t={t} n={i + 1} /> : extra[id]?.(i + 1)}</Fragment>
        })}
        {after?.(order.length + 1)}
      </main>
      <Footer t={t} inert={menuOpen} />
    </>
  )
}
