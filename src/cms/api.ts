import { httpTransport, IS_DEMO, type Method, type Query } from './http'
import type {
  Activity,
  ContentAction,
  ContentItem,
  ContentType,
  Dashboard,
  Fields,
  HomeConfig,
  HomeState,
  Media,
  MediaUse,
  Menus,
  Message,
  MessageKind,
  Notice,
  Page,
  Person,
  PublicItem,
  PublicSettings,
  Redirect,
  Role,
  Session,
  Settings,
  Term,
  User,
  Version,
} from './types'

async function call<T>(method: Method, path: string, body?: unknown, query?: Query): Promise<T> {
  // The demo adapter is loaded only when no server is configured.
  const send = IS_DEMO ? (await import('./mock')).mockTransport : httpTransport
  return (await send(method, path, body, query)) as T
}
const get = <T>(path: string, query?: Query) => call<T>('GET', path, undefined, query)
const post = <T>(path: string, body?: unknown) => call<T>('POST', path, body ?? {})
const put = <T>(path: string, body: unknown) => call<T>('PUT', path, body)
const patch = <T>(path: string, body: unknown) => call<T>('PATCH', path, body)
const del = <T>(path: string) => call<T>('DELETE', path)

/** `firstLogin`: the password is a temporary one, so choosing a new one follows the code. */
export type LoginResult = { twoFactor: true; challenge: string; firstLogin: boolean } | { twoFactor: false; session: Session }
/** `setup` is a one-time token for `activate`; the user has no session until then. */
export type VerifyResult = Session | { setup: string }
/** The only time the server shows this password. */
export type NewAccount = { user: User; temporaryPassword: string }

export const api = {
  auth: {
    login: (email: string, password: string) => post<LoginResult>('/auth/login', { email, password }),
    verify: (challenge: string, code: string) => post<VerifyResult>('/auth/verify', { challenge, code }),
    resend: (challenge: string) => post<{ challenge: string }>('/auth/resend', { challenge }),
    activate: (token: string, password: string) => post<Session>('/auth/activate', { token, password }),
    forgot: (email: string) => post<null>('/auth/forgot', { email }),
    reset: (token: string, password: string) => post<null>('/auth/reset', { token, password }),
    logout: () => post<null>('/auth/logout'),
    me: () => get<Session>('/auth/me'),
    password: (current: string, next: string) => post<null>('/auth/password', { current, next }),
    twoFactor: (enabled: boolean) => post<User>('/auth/two-factor', { enabled }),
    sessions: () => get<{ id: string; device: string; lastSeen: string; current: boolean }[]>('/auth/sessions'),
    endSession: (id: string) => del<null>(`/auth/sessions/${id}`),
  },
  dashboard: () => get<Dashboard>('/admin/dashboard'),
  content: {
    list: (type: ContentType, q: Query = {}) => get<Page<ContentItem>>(`/admin/content/${type}`, q),
    get: (type: ContentType, id: string) =>
      get<{ item: ContentItem; lockedBy: string }>(`/admin/content/${type}/${id}`),
    create: (type: ContentType, fields: Partial<Fields>) => post<ContentItem>(`/admin/content/${type}`, { fields }),
    save: (type: ContentType, id: string, fields: Fields, version: number, autosave: boolean) =>
      patch<ContentItem>(`/admin/content/${type}/${id}`, { fields, version, autosave }),
    act: (type: ContentType, id: string, action: ContentAction, payload: Record<string, unknown> = {}) =>
      post<ContentItem>(`/admin/content/${type}/${id}/actions`, { action, ...payload }),
    versions: (type: ContentType, id: string) => get<Version[]>(`/admin/content/${type}/${id}/versions`),
    restoreVersion: (type: ContentType, id: string, n: number, version: number) =>
      post<ContentItem>(`/admin/content/${type}/${id}/versions/${n}/restore`, { version }),
    lock: (type: ContentType, id: string) => post<{ lockedBy: string }>(`/admin/content/${type}/${id}/lock`),
    unlock: (type: ContentType, id: string) => del<null>(`/admin/content/${type}/${id}/lock`),
  },
  reviews: () => get<Page<ContentItem>>('/admin/reviews'),
  calendar: (from: string, to: string) => get<ContentItem[]>('/admin/calendar', { from, to }),
  home: {
    get: () => get<HomeState>('/admin/home'),
    save: (draft: HomeConfig, version: number) => put<HomeState>('/admin/home', { draft, version }),
    publish: (version: number) => post<HomeState>('/admin/home/publish', { version }),
    discard: (version: number) => post<HomeState>('/admin/home/discard', { version }),
  },
  menus: { get: () => get<Menus>('/admin/menus'), save: (m: Menus) => put<Menus>('/admin/menus', m) },
  media: {
    list: (q: Query = {}) => get<Page<Media>>('/admin/media', q),
    folders: () => get<string[]>('/admin/media/folders'),
    upload: (file: File, folder: string) => {
      const form = new FormData()
      form.set('file', file)
      form.set('folder', folder)
      return call<Media>('POST', '/admin/media', form)
    },
    update: (id: string, data: Partial<Media>) => patch<Media>(`/admin/media/${id}`, data),
    usage: (id: string) => get<MediaUse[]>(`/admin/media/${id}/usage`),
    remove: (id: string) => del<null>(`/admin/media/${id}`),
  },
  messages: {
    list: (q: Query = {}) => get<Page<Message>>('/admin/messages', q),
    get: (id: string) => get<Message>(`/admin/messages/${id}`),
    update: (id: string, data: Partial<Message>) => patch<Message>(`/admin/messages/${id}`, data),
    reply: (id: string, text: string, internal: boolean) =>
      post<Message>(`/admin/messages/${id}/replies`, { text, internal }),
  },
  terms: {
    list: () => get<Term[]>('/admin/taxonomies'),
    save: (t: Omit<Term, 'id'> & { id?: string }) =>
      t.id ? patch<Term>(`/admin/taxonomies/${t.id}`, t) : post<Term>('/admin/taxonomies', t),
    remove: (id: string) => del<null>(`/admin/taxonomies/${id}`),
  },
  users: {
    list: () => get<User[]>('/admin/users'),
    /** Names only; every signed-in member of staff may read it. */
    names: () => get<Person[]>('/admin/users/names'),
    create: (u: Partial<User>) => post<NewAccount>('/admin/users', u),
    save: (u: Partial<User>) => patch<User>(`/admin/users/${u.id}`, u),
    temporaryPassword: (id: string) => post<{ temporaryPassword: string }>(`/admin/users/${id}/temporary-password`),
    sendReset: (id: string) => post<null>(`/admin/users/${id}/send-reset`),
  },
  roles: {
    list: () => get<Role[]>('/admin/roles'),
    save: (r: Partial<Role>) => (r.id ? patch<Role>(`/admin/roles/${r.id}`, r) : post<Role>('/admin/roles', r)),
    remove: (id: string) => del<null>(`/admin/roles/${id}`),
  },
  activity: (q: Query = {}) => get<Page<Activity>>('/admin/activity', q),
  notices: {
    list: () => get<Notice[]>('/admin/notifications'),
    readAll: () => post<null>('/admin/notifications/read'),
  },
  settings: {
    get: () => get<Settings>('/admin/settings'),
    save: (s: Partial<Settings>) => patch<Settings>('/admin/settings', s),
    redirects: () => get<Redirect[]>('/admin/redirects'),
    addRedirect: (r: Omit<Redirect, 'id'>) => post<Redirect>('/admin/redirects', r),
    removeRedirect: (id: string) => del<null>(`/admin/redirects/${id}`),
  },
  public: {
    home: (preview = false) => get<HomeConfig>('/public/home', { preview: preview || undefined }),
    menus: () => get<Menus>('/public/menus'),
    settings: () => get<PublicSettings>('/public/settings'),
    terms: () => get<Term[]>('/public/taxonomies'),
    media: (ids: string[]) => (ids.length ? get<Media[]>('/public/media', { ids: ids.join(',') }) : Promise.resolve([])),
    list: (type: ContentType, q: Query = {}) => get<Page<PublicItem>>(`/public/content/${type}`, q),
    get: (type: ContentType, slug: string, preview = false) =>
      get<PublicItem>(`/public/content/${type}/${encodeURIComponent(slug)}`, { preview: preview || undefined }),
    /** Where an address that no longer exists leads; 404 when nowhere. */
    redirect: (from: string) => get<Pick<Redirect, 'to' | 'permanent'>>('/public/redirects', { from }),
    search: (q: string) => get<Page<PublicItem>>('/public/search', { search: q }),
    send: (m: { kind: MessageKind; name: string; phone: string; email: string; city: string; subject: string; body: string }) =>
      post<{ ref: string }>('/public/messages', m),
    track: (ref: string, contact: string) =>
      post<Pick<Message, 'ref' | 'status' | 'createdAt' | 'subject'> & { replies: { at: string; text: string }[] }>(
        '/public/messages/track',
        { ref, contact },
      ),
  },
}
