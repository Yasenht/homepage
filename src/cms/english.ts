/** The English side of the site: what staff start from, and how an item reads in English. */
import en from '../content/en'
import type { MediaMap } from './Blocks'
import { uid } from './format'
import type { Block, Fields, HomeConfig, HomeEntry, HomeSection, HomeSectionId, Lang, Menus, PublicItem, SettingsText, Term } from './types'

export const HOME_SECTION_EN: Record<HomeSectionId, string> = {
  about: 'About',
  services: 'Services',
  projects: 'Projects',
  process: 'How we work',
  news: 'Latest news',
  quicklinks: 'Quick links',
  stats: 'Figures',
  gallery: 'Photos',
  partners: 'Partners',
}

/** Nothing was ever saved: the server answers with empty texts. */
export const isBlankHome = ({ hero }: HomeConfig) => !`${hero.titleBefore}${hero.titleAccent}${hero.titleAfter}`.trim()
export const isBlankMenus = (m: Menus) => !m.header.length && !m.footer.length

/** The built-in English page as an editable draft, so staff change it instead of starting from nothing. */
export function englishHome(): HomeConfig {
  // Fixed ids: the page of a service keeps its address before staff publish this side, and after.
  let n = 0
  const entry = (title: string, body: string, extra = ''): HomeEntry => ({ id: `en-${++n}`, title, body, extra, mediaId: '' })
  const section = (id: HomeSectionId, visible: boolean, x: Partial<HomeSection>): HomeSection => ({
    id,
    visible,
    label: HOME_SECTION_EN[id],
    titleBefore: '',
    titleAccent: '',
    titleAfter: '',
    intro: '',
    mode: 'auto',
    count: 4,
    itemIds: [],
    entries: [],
    ...x,
  })
  const head = ({ label, titleBefore, titleAccent, titleAfter, intro }: typeof en.projects) => ({ label, titleBefore, titleAccent, titleAfter, intro })
  const h = en.hero
  return {
    hero: {
      titleBefore: h.titleBefore,
      titleAccent: h.titleAccent,
      titleAfter: h.titleAfter,
      lead: h.lead,
      primaryLabel: h.primary,
      primaryHref: '#projects',
      secondaryLabel: h.secondary,
      secondaryHref: '#contact',
      places: h.places,
      workerId: '',
      waterId: '',
      rigId: '',
    },
    sections: [
      section('about', true, {
        label: en.about.label,
        intro: en.about.statement,
        titleAccent: en.about.accentWord,
        entries: en.about.cells.map((c) => entry(c.title, c.body)),
      }),
      section('services', true, {
        ...head({ ...en.services, items: [] }),
        entries: en.services.items.map((s) => entry(s.title, s.body, s.tags.join(', '))),
      }),
      section('projects', true, head(en.projects)),
      section('process', true, {
        ...head({ ...en.process, items: [] }),
        entries: en.process.steps.map((s) => entry(s.title, s.body, s.example)),
      }),
      section('news', true, { titleBefore: 'Latest', titleAccent: 'news', titleAfter: 'from the field.', count: 3 }),
      section('quicklinks', false, {}),
      section('stats', false, {}),
      section('gallery', false, {}),
      section('partners', false, {}),
    ],
  }
}

export function englishMenus(): Menus {
  const links = (hints: boolean) => en.nav.map((x) => ({ id: uid(), label: x.label, hint: hints ? x.hint : '', href: `#${x.id}`, visible: true }))
  return { header: links(true), footer: links(false).filter((x) => x.href !== '#contact') }
}

/** The institution's names and sentences as they stand in the English page, for settings nobody has translated yet. */
export const ENGLISH_SETTINGS: SettingsText = {
  siteName: en.brand.full,
  siteDescription: en.hero.lead,
  address: en.contact.address,
  hours: '',
  followNote: en.contact.followNote,
  rights: en.contact.rights,
  seoTitle: `${en.brand.full} | Libya`,
  seoDescription: en.hero.lead,
  maintenanceMessage: 'Please come back later.',
}
export const SETTINGS_TEXT = Object.keys(ENGLISH_SETTINGS) as (keyof SettingsText)[]

const WRITE = 'اكتبه بالإنجليزية.'

const stillArabic = (s: string) => /[\u0600-\u06FF]/.test(s) && !/[a-z]/i.test(s)
/** Arabic text pasted into an English field is not a translation. */
export const isEnglish = (s: string | undefined) => !!s?.trim() && !stillArabic(s)

function blockWords(b: Block): string {
  if (b.type === 'paragraph') return b.html.replace(/<[^>]*>/g, ' ')
  if (b.type === 'heading') return b.text
  if (b.type === 'list') return b.items.join(' ')
  if (b.type === 'quote') return `${b.text} ${b.cite}`
  if (b.type === 'table') return b.rows.flat().join(' ')
  if (b.type === 'image' || b.type === 'video') return b.caption
  if (b.type === 'file' || b.type === 'button') return b.label
  if (b.type === 'map') return b.places.map((x) => x.name).join(' ')
  return ''
}

/** Arabic texts of an item that still have no English. The server applies the same rule before review and publishing. */
export function missingEnglish(f: Fields): Record<string, string> {
  const t = f.en
  if (!t) return {}
  const p = f.project
  const out: Record<string, string> = {}
  const pair = (key: string, arabic: string | undefined, english: string | undefined) => {
    if (arabic?.trim() && !isEnglish(english)) out[`en.${key}`] = WRITE
  }
  if (!isEnglish(t.title)) out['en.title'] = 'اكتب العنوان بالإنجليزية.'
  if (!isEnglish(t.summary)) out['en.summary'] = 'اكتب الملخص بالإنجليزية.'
  pair('subtitle', f.subtitle, t.subtitle)
  // Photos on their own need no translation.
  if (f.blocks.some((b) => b.type !== 'gallery') && !t.blocks.length) out['en.blocks'] = 'اكتب المحتوى بالإنجليزية.'
  else if (t.blocks.some((b) => stillArabic(blockWords(b)))) out['en.blocks'] = 'ما زال جزء من المحتوى الإنجليزي بالعربية. ترجمه أو احذفه.'
  pair('source', f.news?.source, t.source)
  if (p) {
    pair('kind', p.kind, t.kind)
    pair('objectives', p.objectives, t.objectives)
    pair('city', p.city, t.city)
    pair('place', p.location.name, t.place)
    pair('supervisor', p.supervisor, t.supervisor)
    pair('implementer', p.implementer, t.implementer)
    for (const x of p.stages) pair('stages', x.title, x.titleEn)
    for (const x of p.sites) pair('sites', x.name, x.nameEn)
    for (const x of p.updates) pair('updates', x.text, x.textEn)
    for (const x of p.beforeAfter) pair('beforeAfter', x.caption, x.captionEn)
  }
  return out
}
/** These sit next to their Arabic text in the project form, not in the English tab. */
export const ROW_KEYS = ['en.stages', 'en.sites', 'en.updates', 'en.beforeAfter']

/** The item as English visitors read it, or null without an English title. */
export function toEnglish(x: PublicItem): PublicItem | null {
  const f = x.fields
  const t = f.en
  if (!t?.title.trim()) return null
  const p = f.project
  // The Arabic galleries serve until the English copy has its own.
  const photos = t.blocks.some((b) => b.type === 'gallery') ? [] : f.blocks.filter((b) => b.type === 'gallery')
  return {
    ...x,
    fields: {
      ...f,
      title: t.title,
      subtitle: t.subtitle,
      summary: t.summary,
      author: t.author,
      organization: t.organization,
      blocks: [...t.blocks, ...photos],
      seoTitle: t.seoTitle,
      seoDescription: t.seoDescription,
      ...(f.news ? { news: { ...f.news, source: t.source } } : {}),
      ...(p
        ? {
            project: {
              ...p,
              kind: t.kind,
              objectives: t.objectives,
              city: t.city,
              location: { ...p.location, name: t.place },
              supervisor: t.supervisor,
              implementer: t.implementer,
              // Rows of items published before English existed are left out, not shown in Arabic.
              stages: p.stages.filter((s) => s.titleEn).map((s) => ({ ...s, title: s.titleEn! })),
              sites: p.sites.filter((s) => s.nameEn).map((s) => ({ ...s, name: s.nameEn! })),
              updates: p.updates.filter((u) => u.textEn).map((u) => ({ ...u, text: u.textEn! })),
              beforeAfter: p.beforeAfter.map((c) => ({ ...c, caption: c.captionEn ?? '' })),
            },
          }
        : {}),
    },
  }
}
export const allEnglish = (list: PublicItem[]) => list.map(toEnglish).filter((x) => x !== null)
export const inLang = (list: PublicItem[], lang: Lang) => (lang === 'en' ? allEnglish(list) : list)
/** Asks the server only for items that have an English side. */
export const only = (lang: Lang) => (lang === 'en' ? { lang } : {})

export const termsIn = (terms: Term[], lang: Lang) => (lang === 'en' ? terms.filter((t) => t.nameEn).map((t) => ({ ...t, name: t.nameEn! })) : terms)

const latin = (english: string | undefined, arabic: string) => english || (/[\u0600-\u06FF]/.test(arabic) ? '' : arabic)
export const mediaIn = (media: MediaMap, lang: Lang): MediaMap =>
  lang === 'en' ? Object.fromEntries(Object.entries(media).map(([id, m]) => [id, { ...m, alt: latin(m.altEn, m.alt), credit: latin(m.creditEn, m.credit) }])) : media
