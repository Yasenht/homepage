export type Locale = 'ar' | 'en'

export interface NavItem {
  id: string
  label: string
  hint: string
}

export interface Service {
  title: string
  body: string
  tags: string[]
}

export interface ProjectSite {
  name: string
  /** Official well number, kept LTR. */
  code?: string
}

export interface Project {
  id: string
  kind: string
  title: string
  place: string
  /** ISO date of the source post. */
  date: string
  summary: string
  sites?: ProjectSite[]
  sitesLabel?: string
  photos?: { src: string; alt: string }[]
  source: string
  sourceLabel: string
}

export interface Step {
  title: string
  body: string
  example: string
}

export interface Content {
  locale: Locale
  dir: 'rtl' | 'ltr'
  brand: { line1: string; line2: string; full: string }
  skip: string
  nav: NavItem[]
  ui: {
    menu: string
    close: string
    switchLang: string
    switchLangHref: string
    switchLangCode: string
    themeToDark: string
    themeToLight: string
    headerCta: string
    homeLabel: string
    external: string
    backToTop: string
    swipeHint: string
  }
  hero: {
    titleBefore: string
    titleAccent: string
    titleAfter: string
    lead: string
    primary: string
    secondary: string
    placesLabel: string
    places: string[]
    photoAlts: { worker: string; water: string; rig: string }
  }
  about: {
    label: string
    statement: string
    accentWord: string
    cells: { title: string; body: string }[]
  }
  services: {
    label: string
    titleBefore: string
    titleAccent: string
    titleAfter: string
    intro: string
    items: Service[]
  }
  projects: {
    label: string
    titleBefore: string
    titleAccent: string
    titleAfter: string
    intro: string
    items: Project[]
  }
  process: {
    label: string
    titleBefore: string
    titleAccent: string
    titleAfter: string
    intro: string
    steps: Step[]
  }
  contact: {
    kicker: string
    big: string
    emailLabel: string
    email: string
    phoneLabel: string
    phone: string
    phoneHref: string
    addressLabel: string
    address: string
    facebookLabel: string
    facebook: string
    pageCol: string
    contactCol: string
    followNote: string
    rights: string
  }
}
