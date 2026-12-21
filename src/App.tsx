import { useCallback, useState } from 'react'
import type { Content } from './content/types'
import Header from './components/Header'
import Menu from './components/Menu'
import Hero from './components/Hero'
import About from './components/About'
import Services from './components/Services'
import Projects from './components/Projects'
import Process from './components/Process'
import Footer from './components/Footer'

export default function App({ t }: { t: Content }) {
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
        <About t={t} />
        <Services t={t} />
        <Projects t={t} />
        <Process t={t} />
      </main>
      <Footer t={t} inert={menuOpen} />
    </>
  )
}
