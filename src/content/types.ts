export type Locale = 'ar' | 'en'

export interface NavItem {
  id: string
  label: string
  hint: string
  /** Defaults to the section anchor `#id`. */
  href?: string
}

export interface Service {
  title: string
  body: string
  tags: string[]
  /** Its own page. Without one it opens in place. */
  href?: string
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
  /** Set on inner pages, where the logo leads back to the homepage. */
  homeHref?: string
  /** `logo` replaces the built-in mark; an empty `line2` gives a one-part name. */
  brand: { line1: string; line2: string; full: string; logo?: string }
  skip: string
  nav: NavItem[]
  /** Links of the footer; without them it repeats `nav`. */
  footerNav?: NavItem[]
  /** Inner pages, offered in the menu and the footer next to the links staff chose. */
  pages?: NavItem[]
  ui: {
    menu: string
    close: string
    switchLang: string
    /** Empty hides the link. */
    switchLangHref: string
    switchLangCode: string
    themeToDark: string
    themeToLight: string
    headerCta: string
    headerCtaHref?: string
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
    primaryHref?: string
    secondaryHref?: string
    placesLabel: string
    places: string[]
    photoAlts: { worker: string; water: string; rig: string }
    photoSrcs?: { worker: string; water: string; rig: string }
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
    /** Leads to the full list. */
    more?: { label: string; href: string }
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
    youtube?: string
    x?: string
    /** Opens the address on a map. */
    mapHref?: string
    pageCol: string
    contactCol: string
    followNote: string
    rights: string
  }
}
