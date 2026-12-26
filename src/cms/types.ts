/** Shared contract types. API_REQUIREMENTS.md documents the same shapes; change both together. */

export type ContentType = 'news' | 'posts' | 'pages' | 'projects' | 'documents'

/** Languages of the public site. */
export type Lang = 'ar' | 'en'

export type Status =
  | 'draft'
  | 'in_review'
  | 'changes_requested'
  | 'scheduled'
  | 'published'
  | 'unpublished'
  | 'archived'
  | 'trashed'

export interface Place {
  name: string
  lat: number | null
  lng: number | null
}

export type BlockData =
  | { type: 'paragraph'; html: string }
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'quote'; text: string; cite: string }
  | { type: 'table'; header: boolean; rows: string[][] }
  | { type: 'image'; mediaId: string; caption: string }
  | { type: 'gallery'; mediaIds: string[] }
  | { type: 'video'; url: string; caption: string }
  | { type: 'file'; mediaId: string; label: string }
  | { type: 'button'; label: string; href: string }
  | { type: 'map'; places: Place[] }

export type BlockType = BlockData['type']
export type Block = BlockData & { id: string }

export type ProjectStatus = 'planned' | 'ongoing' | 'completed' | 'stopped'

export interface Stage {
  id: string
  title: string
  titleEn?: string
  date: string
  done: boolean
}

export interface ProjectFields {
  kind: string
  objectives: string
  city: string
  regionId: string
  location: Place
  supervisor: string
  implementer: string
  startDate: string
  expectedEnd: string
  actualEnd: string
  status: ProjectStatus
  progress: number | null
  stages: Stage[]
  sites: { name: string; nameEn?: string; code: string }[]
  updates: { id: string; date: string; text: string; textEn?: string }[]
  beforeAfter: { id: string; beforeId: string; afterId: string; caption: string; captionEn?: string }[]
  reportIds: string[]
  cost: number | null
  costPublic: boolean
}

export type DocumentKind = 'decision' | 'circular' | 'law' | 'tender' | 'report' | 'form'

export interface DocumentFields {
  kind: DocumentKind
  number: string
  issuedAt: string
  deadline: string
  fileId: string
}

export interface NewsFields {
  source: string
  sourceUrl: string
  breaking: boolean
  breakingUntil: string
  onHome: boolean
}

/**
 * English copy of an item. Every Arabic text needs its English before the item goes to review or online;
 * `seoTitle`, `seoDescription`, `author` and `organization` are optional. Unused texts stay empty.
 */
export interface EnglishFields {
  title: string
  subtitle: string
  summary: string
  seoTitle: string
  seoDescription: string
  author: string
  organization: string
  blocks: Block[]
  /** News only. */
  source: string
  /** Projects only, from here on. */
  kind: string
  objectives: string
  city: string
  /** English of `project.location.name`. */
  place: string
  supervisor: string
  implementer: string
}

/** Everything an editor can change, and everything a version stores. */
export interface Fields {
  title: string
  subtitle: string
  summary: string
  slug: string
  coverId: string
  author: string
  organization: string
  categoryId: string
  tags: string[]
  blocks: Block[]
  seoTitle: string
  seoDescription: string
  noindex: boolean
  expiresAt: string
  news?: NewsFields
  project?: ProjectFields
  document?: DocumentFields
  /** Missing while the server does not know it yet. */
  en?: EnglishFields
}

export interface ReviewNote {
  id: string
  by: string
  at: string
  action: string
  text: string
}

export interface ContentItem {
  id: string
  type: ContentType
  /** Working copy. */
  fields: Fields
  /** Status of the working copy. */
  status: Status
  /** What visitors see now; null when nothing is public. */
  live: Fields | null
  publishedAt: string
  scheduledAt: string
  pinned: boolean
  featured: boolean
  ownerId: string
  assigneeIds: string[]
  departmentId: string
  createdAt: string
  updatedAt: string
  updatedBy: string
  /** Optimistic lock; send it back on every write. */
  version: number
  history: ReviewNote[]
  /** Status before trash, so restoring returns the item to it. */
  previousStatus?: Status
}

export interface PublicItem {
  id: string
  type: ContentType
  fields: Fields
  publishedAt: string
  pinned: boolean
  featured: boolean
}

export interface Version {
  n: number
  at: string
  by: string
  note: string
  fields: Fields
}

export type ContentAction =
  | 'submit'
  | 'withdraw'
  | 'return'
  | 'publish'
  | 'schedule'
  | 'unschedule'
  | 'unpublish'
  | 'archive'
  | 'trash'
  | 'restore'
  | 'duplicate'
  | 'pin'
  | 'unpin'
  | 'feature'
  | 'unfeature'
  | 'assign'

export type MediaKind = 'image' | 'document'
export interface Media {
  id: string
  kind: MediaKind
  name: string
  url: string
  alt: string
  altEn?: string
  credit: string
  creditEn?: string
  folder: string
  size: number
  width: number
  height: number
  focal: { x: number; y: number }
  createdAt: string
  createdBy: string
}
export interface MediaUse {
  label: string
  href: string
  live: boolean
}

export type Module =
  | ContentType
  | 'home'
  | 'menus'
  | 'media'
  | 'messages'
  | 'taxonomies'
  | 'branches'
  | 'users'
  | 'roles'
  | 'settings'
  | 'activity'
export type Action =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'restore'
  | 'review'
  | 'approve'
  | 'publish'
  | 'schedule'
  | 'archive'
  | 'export'
  /** Deletes for good what is already in the trash. */
  | 'purge'
export type Scope = 'own' | 'department' | 'all'
export type Grants = Partial<Record<Module, Partial<Record<Action, Scope>>>>

export interface Role {
  id: string
  name: string
  description: string
  system: boolean
  grants: Grants
}
export interface Override {
  module: Module
  action: Action
  scope: Scope | 'none'
  reason: string
}
export interface User {
  id: string
  name: string
  email: string
  roleId: string
  departmentId: string
  active: boolean
  twoFactor: boolean
  /** Has not verified the email and replaced the temporary password yet. */
  pending: boolean
  lastSeen: string
  overrides: Override[]
}
export interface Session {
  user: User
  role: Role
  grants: Grants
}

export type TermKind = 'category' | 'tag' | 'region' | 'department'
export interface Term {
  id: string
  kind: TermKind
  name: string
  /** Departments are not shown to visitors and may leave it empty. */
  nameEn?: string
  /** Content type a category belongs to; empty means all. */
  scope: ContentType | ''
}

/** A place where the institution serves people: a point on the homepage map with a page of its own. */
export interface Branch {
  id: string
  name: string
  city: string
  address: string
  hours: string
  /** English of the four texts above. */
  nameEn: string
  cityEn: string
  addressEn: string
  hoursEn: string
  /** Which heading of the list it stands under. */
  group: 'tripoli' | 'outside'
  /** Exactly one is the main one; it is selected when the page opens. */
  isMain: boolean
  lat: number
  lng: number
  phones: string[]
  /** An extra link on its page; empty when there is none. */
  pageHref: string
  /** What its page tells visitors. These three are missing until the server knows them. */
  description?: string
  descriptionEn?: string
  mediaIds?: string[]
  visible: boolean
}

export type MessageKind = 'message' | 'complaint' | 'suggestion'
export type MessageStatus = 'new' | 'open' | 'answered' | 'closed'
export interface Message {
  id: string
  ref: string
  kind: MessageKind
  status: MessageStatus
  name: string
  phone: string
  email: string
  city: string
  subject: string
  body: string
  createdAt: string
  departmentId: string
  assigneeId: string
  thread: { id: string; at: string; by: string; text: string; internal: boolean }[]
}

export type HomeSectionId =
  | 'about'
  | 'services'
  | 'projects'
  | 'process'
  | 'news'
  | 'quicklinks'
  | 'stats'
  | 'gallery'
  | 'partners'
export interface HomeEntry {
  id: string
  title: string
  body: string
  /** Tags for services, example for process steps, link for quick links and partners. */
  extra: string
  mediaId: string
  /** The page of a service: its explanation, photos and locations. Missing until the server knows them. */
  details?: string
  mediaIds?: string[]
  branchIds?: string[]
}
export interface HomeSection {
  id: HomeSectionId
  visible: boolean
  label: string
  titleBefore: string
  titleAccent: string
  titleAfter: string
  intro: string
  mode: 'auto' | 'manual'
  count: number
  itemIds: string[]
  entries: HomeEntry[]
}
export interface HomeConfig {
  hero: {
    titleBefore: string
    titleAccent: string
    titleAfter: string
    lead: string
    primaryLabel: string
    primaryHref: string
    secondaryLabel: string
    secondaryHref: string
    places: string[]
    workerId: string
    waterId: string
    rigId: string
  }
  sections: HomeSection[]
}
export interface HomeState {
  draft: HomeConfig
  live: HomeConfig
  dirty: boolean
  updatedAt: string
  updatedBy: string
  version: number
}

export interface MenuLink {
  id: string
  label: string
  hint: string
  href: string
  visible: boolean
}
export interface Menus {
  header: MenuLink[]
  footer: MenuLink[]
}

/** Settings that hold sentences or names, and so exist in both languages. */
export interface SettingsText {
  siteName: string
  siteDescription: string
  address: string
  hours: string
  followNote: string
  rights: string
  seoTitle: string
  seoDescription: string
  maintenanceMessage: string
}

export interface Settings {
  siteName: string
  siteDescription: string
  logoId: string
  faviconId: string
  email: string
  phone: string
  address: string
  hours: string
  mapLat: number | null
  mapLng: number | null
  facebook: string
  youtube: string
  x: string
  followNote: string
  rights: string
  seoTitle: string
  seoDescription: string
  indexing: boolean
  notifyReview: boolean
  notifyMessages: boolean
  mailFrom: string
  mailHost: string
  language: 'ar' | 'ar-en'
  maintenance: boolean
  maintenanceMessage: string
  analyticsConnected: boolean
  requireTwoFactor: boolean
  separateApprover: boolean
  allowedBlocks: Record<ContentType, BlockType[]>
  /** Missing while the server does not know it yet. */
  en?: SettingsText
}

/** What visitors may read; the rest of Settings stays inside the dashboard. */
export type PublicSettings = Omit<
  Settings,
  | 'notifyReview'
  | 'notifyMessages'
  | 'mailFrom'
  | 'mailHost'
  | 'analyticsConnected'
  | 'requireTwoFactor'
  | 'separateApprover'
  | 'allowedBlocks'
>

/** Tells the two kinds of 409 apart: someone saved a newer copy, or the item's status forbids the change. */
export type ErrorCode = 'version_conflict' | 'status_conflict'

/** A member of staff in pick lists and next to what they did. Deactivated accounts stay, for their names. */
export interface Person {
  id: string
  name: string
  active: boolean
}

export interface Redirect {
  id: string
  from: string
  to: string
  permanent: boolean
}

export interface Activity {
  id: string
  at: string
  by: string
  action: string
  module: Module
  target: string
  href: string
  detail: string
}
export interface Notice {
  id: string
  at: string
  text: string
  href: string
  read: boolean
}

export interface Page<T> {
  totalCount: number
  results: T[]
}

export interface Dashboard {
  counts: { type: ContentType; total: number; published: number }[]
  pipeline: { draft: number; in_review: number; changes_requested: number; scheduled: number; published: number }
  waiting: ContentItem[]
  mine: ContentItem[]
  upcoming: ContentItem[]
  users: number | null
  messages: Message[]
  newMessages: number
  activity: Activity[]
}
