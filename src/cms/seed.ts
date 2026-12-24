/**
 * Demo data for running the interface without a server.
 * Institution facts come only from src/content/ar.ts. People, messages and workflow states are samples and say so.
 */
import ar from '../content/ar'
import en from '../content/en'
import { BLOCK_TYPES } from './labels'
import { DEFAULT_ROLES } from './permissions'
import type {
  Activity,
  Block,
  BlockData,
  Branch,
  ContentItem,
  ContentType,
  EnglishFields,
  Fields,
  HomeConfig,
  HomeEntry,
  HomeSection,
  Media,
  Menus,
  Message,
  Notice,
  ProjectFields,
  Redirect,
  Role,
  Settings,
  Status,
  Term,
  User,
  Version,
} from './types'

export interface DB {
  users: User[]
  roles: Role[]
  terms: Term[]
  content: ContentItem[]
  versions: Record<string, Version[]>
  media: Media[]
  messages: Message[]
  home: { draft: HomeConfig; live: HomeConfig; updatedAt: string; updatedBy: string; version: number }
  menus: Menus
  /** Added after the first demo release, so stored demo data may lack them. */
  homeEn?: DB['home']
  menusEn?: Menus
  settings: Settings
  redirects: Redirect[]
  activity: Activity[]
  notices: (Notice & { userId: string })[]
  locks: Record<string, { userId: string; until: number }>
  branches?: Branch[]
  temporaryPasswords?: Record<string, string>
}

const ago = (hours: number) => new Date(Date.now() - hours * 3600_000).toISOString()
let n = 0
const id = (p: string) => `${p}-${++n}`
const b = (data: BlockData): Block => ({ ...data, id: id('b') })
const p = (html: string) => b({ type: 'paragraph', html })

/** The headquarters' address and phone are real, its point is approximate. The others only show how the map looks. */
export const demoBranches = (): Branch[] => {
  const example = (key: string, name: string, nameEn: string, lat: number, lng: number): Branch => ({
    id: key,
    name: `${name} (مثال)`,
    nameEn: `${nameEn} (example)`,
    city: name,
    cityEn: nameEn,
    address: '',
    addressEn: '',
    hours: '',
    hoursEn: '',
    group: 'outside',
    isMain: false,
    lat,
    lng,
    phones: [],
    pageHref: '',
    visible: true,
  })
  return [
    {
      ...example('br-hq', 'طرابلس', 'Tripoli', 32.872, 13.17),
      name: 'المقر الرئيسي',
      nameEn: 'Headquarters',
      address: ar.contact.address,
      addressEn: en.contact.address,
      group: 'tripoli',
      isMain: true,
      phones: [ar.contact.phone],
      pageHref: '#/contact',
    },
    example('br-misrata', 'مصراتة', 'Misrata', 32.375, 15.092),
    example('br-benghazi', 'بنغازي', 'Benghazi', 32.117, 20.067),
    example('br-sabha', 'سبها', 'Sabha', 27.038, 14.428),
  ]
}

export const emptyEnglish = (type: ContentType): EnglishFields => ({
  title: '',
  subtitle: '',
  summary: '',
  seoTitle: '',
  seoDescription: '',
  author: '',
  organization: en.brand.full,
  blocks: [],
  source: '',
  kind: '',
  objectives: '',
  city: '',
  place: '',
  supervisor: type === 'projects' ? en.brand.full : '',
  implementer: '',
})

export function emptyFields(type: ContentType): Fields {
  return {
    en: emptyEnglish(type),
    title: '',
    subtitle: '',
    summary: '',
    slug: '',
    coverId: '',
    author: '',
    organization: ar.brand.full,
    categoryId: '',
    tags: [],
    blocks: [],
    seoTitle: '',
    seoDescription: '',
    noindex: false,
    expiresAt: '',
    ...(type === 'news' ? { news: { source: '', sourceUrl: '', breaking: false, breakingUntil: '', onHome: true } } : {}),
    ...(type === 'projects'
      ? {
          project: {
            kind: '',
            objectives: '',
            city: '',
            regionId: '',
            location: { name: '', lat: null, lng: null },
            supervisor: ar.brand.full,
            implementer: '',
            startDate: '',
            expectedEnd: '',
            actualEnd: '',
            status: 'planned',
            progress: null,
            stages: [],
            sites: [],
            updates: [],
            beforeAfter: [],
            reportIds: [],
            cost: null,
            costPublic: false,
          },
        }
      : {}),
    ...(type === 'documents' ? { document: { kind: 'decision', number: '', issuedAt: '', deadline: '', fileId: '' } } : {}),
  }
}

export function seed(): DB {
  n = 0
  const user = (uidv: string, name: string, roleId: string, departmentId: string, over: Partial<User> = {}): User => ({
    id: uidv,
    name,
    email: `${uidv}@example.test`,
    roleId,
    departmentId,
    active: true,
    twoFactor: false,
    pending: false,
    lastSeen: ago(Number(uidv.length) * 7),
    overrides: [],
    ...over,
  })
  const users: User[] = [
    user('sysadmin', 'مدير النظام (تجريبي)', 'sysadmin', 'dep-media'),
    user('siteadmin', 'مدير الموقع (تجريبي)', 'siteadmin', 'dep-media'),
    user('chief', 'رئيس التحرير (تجريبي)', 'chief', 'dep-media'),
    user('news', 'محرر أخبار (تجريبي)', 'news', 'dep-media'),
    user('posts', 'محرر منشورات (تجريبي)', 'posts', 'dep-admin'),
    user('projects', 'مسؤول مشاريع (تجريبي)', 'projects', 'dep-tech'),
    user('pages', 'محرر صفحات (تجريبي)', 'pages', 'dep-media'),
    user('media', 'مسؤول وسائط (تجريبي)', 'media', 'dep-media'),
    user('comms', 'مسؤول تواصل (تجريبي)', 'comms', 'dep-tech'),
    user('viewer', 'مشاهد (تجريبي)', 'viewer', 'dep-admin'),
  ]

  const terms: Term[] = [
    { id: 'cat-field', kind: 'category', name: 'أعمال ميدانية', nameEn: 'Field work', scope: 'news' },
    { id: 'cat-meet', kind: 'category', name: 'لقاءات وزيارات', nameEn: 'Meetings and visits', scope: 'news' },
    { id: 'cat-lab', kind: 'category', name: 'مختبر تحليل المياه', nameEn: 'Water lab', scope: '' },
    { id: 'cat-ann', kind: 'category', name: 'إعلانات', nameEn: 'Announcements', scope: 'posts' },
    { id: 'tag-return', kind: 'tag', name: 'عودة الحياة', nameEn: 'Return of Life', scope: '' },
    { id: 'tag-pumps', kind: 'tag', name: 'مضخات غاطسة', nameEn: 'Submersible pumps', scope: '' },
    { id: 'reg-west', kind: 'region', name: 'المنطقة الغربية', nameEn: 'Western Region', scope: '' },
    { id: 'reg-mid', kind: 'region', name: 'المنطقة الوسطى', nameEn: 'Central Region', scope: '' },
    { id: 'dep-tech', kind: 'department', name: 'الشؤون الفنية', scope: '' },
    { id: 'dep-admin', kind: 'department', name: 'الشؤون الإدارية والمالية', scope: '' },
    { id: 'dep-media', kind: 'department', name: 'الإعلام (افتراضي)', scope: '' },
  ]

  const pics: [string, string, number, number][] = [
    ['worker', ar.hero.photoAlts.worker, 250, 560],
    ['water-pipe', ar.hero.photoAlts.water, 170, 160],
    ['rig-mountain', ar.hero.photoAlts.rig, 230, 170],
    ['rig-sky', 'برج حفر أمام السماء', 125, 270],
    ['wellhead', 'فوهة بئر مجهزة', 220, 280],
    ...ar.projects.items[0].photos!.map((x): [string, string, number, number] => [
      x.src.replace('/images/', '').replace('.jpg', ''),
      x.alt,
      266,
      266,
    ]),
  ]
  const media: Media[] = pics.map(([name, alt, width, height], i) => ({
    id: `m-${name}`,
    kind: 'image',
    name: `${name}.jpg`,
    url: `/images/${name}.jpg`,
    alt,
    credit: 'صفحة الجهاز على فيسبوك',
    folder: name.startsWith('field') ? 'صيانة فوار العمود' : 'صور عامة',
    size: 0,
    width,
    height,
    focal: { x: 50, y: 50 },
    createdAt: ago(48 + i),
    createdBy: 'media',
  }))

  const content: ContentItem[] = []
  const versions: Record<string, Version[]> = {}
  const add = (
    type: ContentType,
    key: string,
    status: Status,
    ownerId: string,
    hours: number,
    fields: Partial<Fields>,
    over: Partial<ContentItem> = {},
  ) => {
    const f: Fields = { ...emptyFields(type), slug: key, ...fields }
    const pub = status === 'published'
    const it: ContentItem = {
      id: `${type}-${key}`,
      type,
      fields: f,
      status,
      live: pub ? structuredClone(f) : null,
      publishedAt: pub ? ago(hours) : '',
      scheduledAt: '',
      pinned: false,
      featured: false,
      ownerId,
      assigneeIds: [],
      departmentId: users.find((u) => u.id === ownerId)?.departmentId ?? '',
      createdAt: ago(hours + 5),
      updatedAt: ago(hours),
      updatedBy: ownerId,
      version: 1,
      history: [],
      ...over,
    }
    content.push(it)
    versions[it.id] = [{ n: 1, at: it.updatedAt, by: ownerId, note: 'النسخة الأولى', fields: structuredClone(f) }]
    return it
  }

  const covers: Record<string, string> = { mardoom: 'm-field-tripod', misrata: 'm-wellhead', zawiya: 'm-rig-sky', batin: 'm-rig-mountain' }
  const facts: Record<string, Partial<ProjectFields>> = {
    mardoom: { city: 'المردوم', status: 'ongoing' },
    misrata: { city: 'مصراتة', regionId: 'reg-mid', status: 'ongoing' },
    zawiya: { city: 'الزاوية', regionId: 'reg-west', status: 'ongoing' },
    batin: { city: 'باطن الجبل', status: 'completed' },
  }
  const towns: Record<string, string> = { mardoom: 'Al-Mardoom', misrata: 'Misrata', zawiya: 'Zawiya', batin: 'Batin Al-Jabal' }
  for (const pr of ar.projects.items) {
    const e = en.projects.items.find((x) => x.id === pr.id)!
    const base = emptyFields('projects').project!
    add(
      'projects',
      pr.id,
      'published',
      'projects',
      0,
      {
        title: pr.title,
        summary: pr.summary,
        en: {
          ...emptyEnglish('projects'),
          title: e.title,
          summary: e.summary,
          kind: e.kind,
          city: towns[pr.id],
          place: e.place,
          blocks: [p(e.summary), b({ type: 'button', label: e.sourceLabel, href: e.source })],
        },
        coverId: covers[pr.id],
        tags: ['tag-return'],
        blocks: [
          p(pr.summary),
          ...(pr.photos ? [b({ type: 'gallery', mediaIds: pr.photos.map((x) => `m-${x.src.slice(8, -4)}`) })] : []),
          b({ type: 'button', label: pr.sourceLabel, href: pr.source }),
        ],
        project: {
          ...base,
          kind: pr.kind,
          location: { name: pr.place, lat: null, lng: null },
          sites: pr.sites?.map((s, i) => ({ name: s.name, nameEn: e.sites?.[i].name ?? '', code: s.code ?? '' })) ?? [],
          updates: [{ id: id('u'), date: pr.date, text: pr.summary, textEn: e.summary }],
          ...facts[pr.id],
        },
      },
      { publishedAt: `${pr.date}T10:00:00.000Z`, updatedAt: `${pr.date}T10:00:00.000Z`, featured: pr.id === 'mardoom' },
    )
  }

  const news = (sourceUrl: string, extra = {}) => ({
    source: 'صفحة الجهاز على فيسبوك',
    sourceUrl,
    breaking: false,
    breakingUntil: '',
    onHome: true,
    ...extra,
  })
  const [mardoom, misrata, zawiya, batin] = ar.projects.items
  add(
    'news',
    'mardoom-maintenance',
    'published',
    'news',
    0,
    {
      title: 'انطلاق صيانة فوار العمود في بلدية المردوم',
      summary: mardoom.summary,
      coverId: 'm-field-team',
      categoryId: 'cat-field',
      tags: ['tag-return'],
      blocks: [p(mardoom.summary), b({ type: 'image', mediaId: 'm-field-valve', caption: 'تركيب صمام على خط المياه في موقع البئر' })],
      news: news(mardoom.source),
    },
    { publishedAt: '2026-11-26T10:00:00.000Z', updatedAt: '2026-11-26T10:00:00.000Z', featured: true, pinned: true },
  )
  add(
    'news',
    'zawiya-wells-tour',
    'published',
    'news',
    0,
    {
      title: 'قسم الحفر يتابع آبار الزاوية المنفّذة وقيد التنفيذ',
      summary: zawiya.summary,
      coverId: 'm-rig-sky',
      categoryId: 'cat-field',
      blocks: [
        p(zawiya.summary),
        b({ type: 'heading', level: 2, text: 'المواقع التي شملتها الجولة' }),
        b({ type: 'table', header: true, rows: [['الموقع', 'رقم البئر'], ...zawiya.sites!.map((s) => [s.name, s.code!])] }),
      ],
      news: news(zawiya.source),
    },
    { publishedAt: '2026-11-12T10:00:00.000Z', updatedAt: '2026-11-12T10:00:00.000Z' },
  )
  add(
    'news',
    'batin-aljabal-visit',
    'in_review',
    'news',
    3,
    {
      title: 'زيارة ميدانية لمتابعة آبار باطن الجبل',
      summary: batin.summary,
      coverId: 'm-rig-mountain',
      categoryId: 'cat-meet',
      blocks: [p(batin.summary)],
      news: news(batin.source),
    },
    { history: [{ id: id('h'), by: 'news', at: ago(3), action: 'submit', text: '' }] },
  )
  add(
    'news',
    'misrata-pumps',
    'changes_requested',
    'news',
    20,
    {
      title: 'إرساء المضخات الغاطسة في 7 مواقع بمصراتة',
      summary: misrata.summary,
      categoryId: 'cat-field',
      tags: ['tag-pumps'],
      blocks: [p(misrata.summary), b({ type: 'list', ordered: false, items: misrata.sites!.map((s) => s.name) })],
      news: news(misrata.source),
    },
    {
      history: [
        { id: id('h'), by: 'news', at: ago(28), action: 'submit', text: '' },
        { id: id('h'), by: 'chief', at: ago(20), action: 'return', text: 'أضف صورة رئيسية من أحد المواقع قبل النشر.' },
      ],
    },
  )
  add('posts', 'water-lab', 'draft', 'posts', 30, {
    title: 'مختبر تحليل المياه',
    summary: ar.services.items[3].body,
    categoryId: 'cat-lab',
    blocks: [p(ar.services.items[3].body)],
  })
  add('pages', 'about', 'published', 'pages', 200, {
    title: 'عن الجهاز',
    summary: ar.about.statement,
    blocks: [
      p(ar.about.statement),
      ...ar.about.cells.flatMap((c) => [b({ type: 'heading', level: 2, text: c.title }), p(c.body)]),
    ],
  })
  for (const [key, title] of [
    ['privacy', 'سياسة الخصوصية'],
    ['terms', 'شروط الاستخدام'],
    ['structure', 'الهيكل التنظيمي'],
    ['faq', 'الأسئلة الشائعة'],
  ])
    add('pages', key, 'draft', 'pages', 100, { title, summary: '' })

  const entry = (title: string, body: string, extra = '', mediaId = ''): HomeEntry => ({ id: id('e'), title, body, extra, mediaId })
  const section = (sid: HomeSection['id'], visible: boolean, over: Partial<HomeSection>): HomeSection => ({
    id: sid,
    visible,
    label: '',
    titleBefore: '',
    titleAccent: '',
    titleAfter: '',
    intro: '',
    mode: 'auto',
    count: 4,
    itemIds: [],
    entries: [],
    ...over,
  })
  const head = (s: { label: string; titleBefore: string; titleAccent: string; titleAfter: string; intro: string }) => ({
    label: s.label,
    titleBefore: s.titleBefore,
    titleAccent: s.titleAccent,
    titleAfter: s.titleAfter,
    intro: s.intro,
  })
  const home: HomeConfig = {
    hero: {
      titleBefore: ar.hero.titleBefore,
      titleAccent: ar.hero.titleAccent,
      titleAfter: ar.hero.titleAfter,
      lead: ar.hero.lead,
      primaryLabel: ar.hero.primary,
      primaryHref: '#projects',
      secondaryLabel: ar.hero.secondary,
      secondaryHref: '#contact',
      places: ar.hero.places,
      workerId: 'm-worker',
      waterId: 'm-water-pipe',
      rigId: 'm-rig-mountain',
    },
    sections: [
      section('about', true, {
        label: ar.about.label,
        intro: ar.about.statement,
        titleAccent: ar.about.accentWord,
        entries: ar.about.cells.map((c) => entry(c.title, c.body)),
      }),
      section('services', true, {
        ...head(ar.services),
        entries: ar.services.items.map((s) => entry(s.title, s.body, s.tags.join('، '))),
      }),
      section('projects', true, {
        ...head(ar.projects),
        mode: 'manual',
        itemIds: ar.projects.items.map((x) => `projects-${x.id}`),
      }),
      section('process', true, { ...head(ar.process), entries: ar.process.steps.map((s) => entry(s.title, s.body, s.example)) }),
      section('news', false, { label: 'الأخبار', titleBefore: 'آخر', titleAccent: 'الأخبار', titleAfter: 'من الميدان.', count: 3 }),
      section('quicklinks', false, { label: 'روابط سريعة', titleAccent: 'روابط سريعة' }),
      section('stats', false, { label: 'أرقام', titleAccent: 'الجهاز بالأرقام' }),
      section('gallery', false, { label: 'الصور', titleBefore: 'صور من', titleAccent: 'الميدان' }),
      section('partners', false, { label: 'الشركاء', titleAccent: 'شركاؤنا' }),
    ],
  }

  const link = (label: string, hint: string, href: string) => ({ id: id('l'), label, hint, href, visible: true })
  const menus: Menus = {
    header: ar.nav.map((x) => link(x.label, x.hint, `#${x.id}`)),
    footer: ar.nav.filter((x) => x.id !== 'contact').map((x) => link(x.label, '', `#${x.id}`)),
  }

  const all = [...BLOCK_TYPES]
  const settings: Settings = {
    siteName: ar.brand.full,
    siteDescription: ar.hero.lead,
    logoId: '',
    faviconId: '',
    email: ar.contact.email,
    phone: ar.contact.phone,
    address: ar.contact.address,
    hours: '',
    mapLat: null,
    mapLng: null,
    facebook: ar.contact.facebook,
    youtube: '',
    x: '',
    followNote: ar.contact.followNote,
    rights: ar.contact.rights,
    seoTitle: `${ar.brand.full} | حفر الآبار وصيانتها في ليبيا`,
    seoDescription: ar.hero.lead,
    indexing: true,
    notifyReview: true,
    notifyMessages: true,
    mailFrom: '',
    mailHost: '',
    language: 'ar-en',
    maintenance: false,
    maintenanceMessage: 'نجري أعمال صيانة على الموقع. عد إلينا بعد قليل.',
    analyticsConnected: false,
    requireTwoFactor: false,
    separateApprover: false,
    allowedBlocks: { news: all, posts: all, projects: all, pages: all, documents: ['paragraph', 'heading', 'list', 'table', 'file'] },
  }

  const messages: Message[] = [
    {
      id: 'msg-1',
      ref: 'JW-2026-0001',
      kind: 'complaint',
      status: 'new',
      name: 'مرسل تجريبي',
      phone: '0910000000',
      email: '',
      city: 'الزاوية',
      subject: 'رسالة تجريبية: انقطاع المياه عن الحي',
      body: 'هذه رسالة تجريبية لعرض شكل الشكوى في اللوحة. لا تمثل شكوى حقيقية.',
      createdAt: ago(5),
      departmentId: 'dep-tech',
      assigneeId: '',
      thread: [],
    },
    {
      id: 'msg-2',
      ref: 'JW-2026-0002',
      kind: 'message',
      status: 'open',
      name: 'مرسل تجريبي',
      phone: '',
      email: 'visitor@example.test',
      city: 'مصراتة',
      subject: 'رسالة تجريبية: استفسار عن تحليل المياه',
      body: 'هذه رسالة تجريبية لعرض شكل الاستفسار في اللوحة.',
      createdAt: ago(49),
      departmentId: 'dep-tech',
      assigneeId: 'comms',
      thread: [{ id: id('t'), at: ago(40), by: 'comms', text: 'حُوّلت إلى الشؤون الفنية.', internal: true }],
    },
  ]

  return {
    users,
    roles: structuredClone(DEFAULT_ROLES),
    terms,
    content,
    versions,
    media,
    messages,
    home: { draft: structuredClone(home), live: home, updatedAt: ago(100), updatedBy: 'siteadmin', version: 1 },
    menus,
    settings: { ...settings, en: { siteName: '', siteDescription: '', address: '', hours: '', followNote: '', rights: '', seoTitle: '', seoDescription: '', maintenanceMessage: '' } },
    redirects: [],
    activity: [
      {
        id: id('a'),
        at: ago(3),
        by: 'news',
        action: 'أرسل إلى المراجعة',
        module: 'news',
        target: 'زيارة ميدانية لمتابعة آبار باطن الجبل',
        href: '/news/news-batin-aljabal-visit',
        detail: '',
      },
      {
        id: id('a'),
        at: ago(20),
        by: 'chief',
        action: 'أعاد للتعديل',
        module: 'news',
        target: 'إرساء المضخات الغاطسة في 7 مواقع بمصراتة',
        href: '/news/news-misrata-pumps',
        detail: 'أضف صورة رئيسية من أحد المواقع قبل النشر.',
      },
    ],
    notices: [
      {
        id: id('n'),
        userId: 'chief',
        at: ago(3),
        text: 'خبر بانتظار مراجعتك: زيارة ميدانية لمتابعة آبار باطن الجبل',
        href: '/news/news-batin-aljabal-visit',
        read: false,
      },
      {
        id: id('n'),
        userId: 'news',
        at: ago(20),
        text: 'أُعيد خبرك للتعديل: إرساء المضخات الغاطسة في 7 مواقع بمصراتة',
        href: '/news/news-misrata-pumps',
        read: false,
      },
    ],
    locks: {},
    branches: demoBranches(),
  }
}
