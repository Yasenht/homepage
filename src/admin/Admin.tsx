import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Bell,
  CalendarDays,
  ClipboardCheck,
  ExternalLink,
  FileText,
  FolderOpen,
  History,
  House,
  Images,
  KeyRound,
  LayoutTemplate,
  ListTree,
  LogOut,
  MapPin,
  Menu as MenuIcon,
  MessageSquare,
  Moon,
  Newspaper,
  PanelsTopLeft,
  Settings as SettingsIcon,
  Sun,
  Tags,
  UserRound,
  Users as UsersIcon,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react'
import { api } from '../cms/api'
import { fmtAgo, fmtNumber } from '../cms/format'
import { go, toApiError, useQuery, useRoute } from '../cms/hooks'
import { IS_DEMO } from '../cms/http'
import { CONTENT_TYPES, MODULE, TYPE } from '../cms/labels'
import { allows } from '../cms/permissions'
import type { ContentType, Module, Session, Term } from '../cms/types'
import { Ctx, type AdminCtx, type AskOptions } from './ctx'
import { ActivityLog } from './screens/ActivityLog'
import { Branches } from './screens/Branches'
import { Calendar } from './screens/Calendar'
import { ContentList } from './screens/ContentList'
import { Editor } from './screens/Editor'
import { HomeManager } from './screens/HomeManager'
import { Login } from './screens/Login'
import { MediaLibrary } from './screens/MediaLibrary'
import { Menus } from './screens/Menus'
import { Messages } from './screens/Messages'
import { Overview } from './screens/Overview'
import { Profile } from './screens/Profile'
import { Reviews } from './screens/Reviews'
import { Roles } from './screens/Roles'
import { SettingsScreen } from './screens/Settings'
import { Taxonomies } from './screens/Taxonomies'
import { Users } from './screens/Users'
import { AskDialog, Btn, Empty, IconBtn, LinkBtn } from './ui'

interface NavLink {
  href: string
  label: string
  icon: LucideIcon
  module?: Module
  count?: number
}

const TYPE_ICON: Record<ContentType, LucideIcon> = {
  news: Newspaper,
  projects: Wrench,
  pages: FileText,
  documents: FolderOpen,
}

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  return {
    dark,
    toggle: () => {
      document.documentElement.classList.toggle('dark', !dark)
      try {
        localStorage.setItem('theme', dark ? 'light' : 'dark')
      } catch {
        /* storage blocked: the choice lasts for this visit */
      }
      setDark(!dark)
    },
  }
}

function Notices() {
  const { path } = useRoute()
  const { data, reload } = useQuery(api.notices.list, path)
  const pop = useRef<HTMLDivElement>(null)
  const unread = data?.filter((n) => !n.read).length ?? 0
  return (
    <>
      <button type="button" className="a-iconbtn a-bell" popoverTarget="notices" aria-label={unread ? `الإشعارات، ${fmtNumber(unread)} غير مقروءة` : 'الإشعارات'}>
        <Bell size={18} strokeWidth={1.75} aria-hidden="true" />
        {unread ? <span aria-hidden="true">{fmtNumber(unread)}</span> : null}
      </button>
      <div id="notices" popover="auto" ref={pop} className="a-notices" role="group" aria-label="الإشعارات">
        <header>
          <h2>الإشعارات</h2>
          {unread ? (
            <Btn
              small
              tone="quiet"
              onClick={async () => {
                await api.notices.readAll()
                void reload()
              }}
            >
              تحديد الكل كمقروء
            </Btn>
          ) : null}
        </header>
        {data?.length ? (
          <ul>
            {data.map((n) => (
              <li key={n.id} className={n.read ? '' : 'is-new'}>
                <a href={`#${n.href}`} onClick={() => pop.current?.hidePopover()}>
                  {n.text}
                  <small>{fmtAgo(n.at)}</small>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p>لا توجد إشعارات. سنخبرك هنا عندما يُراجع محتواك أو يُسند إليك عمل.</p>
        )}
      </div>
    </>
  )
}

function Shell({ session, signOut }: { session: Session; signOut: () => void }) {
  const { user, role } = session
  const { parts, path } = useRoute()
  const [open, setOpen] = useState(false)
  const { dark, toggle } = useTheme()
  const [toasts, setToasts] = useState<{ id: number; text: string; tone: 'ok' | 'bad' }[]>([])
  const [asking, setAsking] = useState<{ o: AskOptions; done: (v: string | boolean) => void }>()
  const shared = useQuery(async () => {
    const [people, terms, settings] = await Promise.all([api.users.names(), api.terms.list(), api.settings.get()])
    return { people, terms, english: !!settings.en && settings.language === 'ar-en' }
  }, 'shared')
  const badges = useQuery(api.dashboard, path)
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
  }, [path])

  const toast = useCallback((text: string, tone: 'ok' | 'bad' = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t.slice(-2), { id, text, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'bad' ? 8000 : 4000)
  }, [])
  const ask = useCallback(
    (o: AskOptions) =>
      new Promise<string | boolean>((resolve) =>
        setAsking({
          o,
          done: (v) => {
            setAsking(undefined)
            resolve(v)
          },
        }),
      ),
    [],
  )
  const people = shared.data?.people
  const terms: Term[] | undefined = shared.data?.terms
  const english = !!shared.data?.english
  const refreshShared = shared.reload
  const ctx = useMemo<AdminCtx>(
    () => ({
      session,
      can: (m, a, rec) => allows(session.grants, session.user, m, a, rec),
      people: people ?? [],
      nameOf: (id) => people?.find((p) => p.id === id)?.name ?? (id === 'النظام' ? id : ''),
      terms: terms ?? [],
      termName: (id) => terms?.find((t) => t.id === id)?.name ?? '',
      refreshShared,
      english,
      toast,
      ask,
    }),
    [session, people, terms, english, refreshShared, toast, ask],
  )

  const reviewer = CONTENT_TYPES.some((t) => ctx.can(t, 'review'))
  const anyContent = CONTENT_TYPES.some((t) => ctx.can(t, 'view'))
  const groups: { title?: string; links: (NavLink | false)[] }[] = [
    {
      links: [
        { href: '/', label: 'الرئيسية', icon: House },
        reviewer && { href: '/reviews', label: 'المراجعة', icon: ClipboardCheck, count: badges.data?.waiting.length },
        anyContent && { href: '/calendar', label: 'تقويم النشر', icon: CalendarDays },
      ],
    },
    { title: 'المحتوى', links: CONTENT_TYPES.map((t) => ({ href: `/${t}`, label: TYPE[t].many, icon: TYPE_ICON[t], module: t })) },
    {
      title: 'الموقع',
      links: [
        { href: '/home', label: MODULE.home, icon: LayoutTemplate, module: 'home' },
        { href: '/menus', label: MODULE.menus, icon: ListTree, module: 'menus' },
        { href: '/branches', label: MODULE.branches, icon: MapPin, module: 'branches' },
        { href: '/media', label: MODULE.media, icon: Images, module: 'media' },
        { href: '/taxonomies', label: MODULE.taxonomies, icon: Tags, module: 'taxonomies' },
        { href: '/messages', label: MODULE.messages, icon: MessageSquare, module: 'messages', count: badges.data?.newMessages },
      ],
    },
    {
      title: 'الإدارة',
      links: [
        { href: '/users', label: MODULE.users, icon: UsersIcon, module: 'users' },
        { href: '/roles', label: MODULE.roles, icon: KeyRound, module: 'roles' },
        { href: '/activity', label: MODULE.activity, icon: History, module: 'activity' },
        { href: '/settings', label: MODULE.settings, icon: SettingsIcon, module: 'settings' },
      ],
    },
  ]

  // Posts are news now; old links in the activity log and the notices keep their ids.
  const a = parts[0] === 'posts' ? 'news' : (parts[0] ?? '')
  const b = parts[1]
  const type = CONTENT_TYPES.find((t) => t === a)
  const module = type ?? (['home', 'menus', 'branches', 'media', 'taxonomies', 'messages', 'users', 'roles', 'activity', 'settings'].includes(a) ? (a as Module) : undefined)
  let screen = (
    <Empty title="هذه الصفحة غير موجودة">
      <LinkBtn href="#/">اذهب إلى الرئيسية</LinkBtn>
    </Empty>
  )
  if (module && !ctx.can(module, 'view'))
    screen = (
      <Empty title="هذه الصفحة خارج صلاحياتك">
        <p>دورك الحالي «{role.name}» لا يشمل {MODULE[module]}. اطلب الصلاحية من مدير النظام.</p>
        <LinkBtn href="#/">اذهب إلى الرئيسية</LinkBtn>
      </Empty>
    )
  else if (type) screen = b ? <Editor key={b} type={type} id={b} /> : <ContentList key={type} type={type} />
  else if (a === '') screen = <Overview />
  else if (a === 'reviews') screen = <Reviews />
  else if (a === 'calendar') screen = <Calendar />
  else if (a === 'home') screen = <HomeManager />
  else if (a === 'menus') screen = <Menus />
  else if (a === 'branches') screen = <Branches />
  else if (a === 'media') screen = <MediaLibrary />
  else if (a === 'taxonomies') screen = <Taxonomies />
  else if (a === 'messages') screen = <Messages id={b} />
  else if (a === 'users') screen = <Users />
  else if (a === 'roles') screen = <Roles />
  else if (a === 'activity') screen = <ActivityLog />
  else if (a === 'settings') screen = <SettingsScreen />
  else if (a === 'profile') screen = <Profile signOut={signOut} />

  return (
    <Ctx.Provider value={ctx}>
      <a className="skip-link" href="#main">
        تخطَّ إلى المحتوى
      </a>
      <div className={`a-shell${open ? ' is-open' : ''}`}>
        <aside className="a-side" id="side">
          <a className="a-brand" href="#/">
            <img src="/brand/logo-mark-160.png" alt="" width="40" height="40" />
            <span>
              <strong>إدارة الموقع</strong>
              <small>الجهاز التنفيذي لحفر وصيانة آبار المياه</small>
            </span>
          </a>
          <nav aria-label="أقسام اللوحة">
            {groups.map((g, i) => {
              const links = g.links.filter((l): l is NavLink => !!l && (!l.module || ctx.can(l.module, 'view')))
              return links.length ? (
                <div key={i}>
                  {g.title ? <h2>{g.title}</h2> : null}
                  <ul>
                    {links.map((l) => {
                      const on = l.href === '/' ? path === '/' : path === l.href || path.startsWith(`${l.href}/`)
                      return (
                        <li key={l.href}>
                          <a href={`#${l.href}`} aria-current={on ? 'page' : undefined}>
                            <l.icon size={18} strokeWidth={1.75} aria-hidden="true" />
                            <span>{l.label}</span>
                            {l.count ? <span className="a-count">{fmtNumber(l.count)}</span> : null}
                          </a>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ) : null
            })}
          </nav>
        </aside>
        <button type="button" className="a-scrim" aria-label="إغلاق القائمة" tabIndex={-1} onClick={() => setOpen(false)} />

        <div className="a-main">
          <header className="a-top">
            <button type="button" className="a-iconbtn a-burger" aria-label={open ? 'إغلاق القائمة' : 'فتح القائمة'} aria-expanded={open} aria-controls="side" onClick={() => setOpen(!open)}>
              {open ? <X size={18} aria-hidden="true" /> : <MenuIcon size={18} aria-hidden="true" />}
            </button>
            {IS_DEMO ? <p className="a-demo">وضع تجريبي: التعديلات تُحفظ في هذا المتصفح فقط</p> : <span />}
            <div className="a-top-end">
              <a className="a-iconbtn" href="/pages/" target="_blank" rel="noopener" aria-label="فتح الموقع في نافذة جديدة" title="فتح الموقع">
                <ExternalLink size={18} strokeWidth={1.75} aria-hidden="true" />
              </a>
              <IconBtn icon={dark ? Sun : Moon} label={dark ? 'الوضع الفاتح' : 'الوضع الداكن'} onClick={toggle} />
              <Notices />
              <a className="a-user" href="#/profile" aria-label={`حسابي: ${user.name}`}>
                <UserRound size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>
                  <strong>{user.name}</strong>
                  <small>{role.name}</small>
                </span>
              </a>
              <IconBtn icon={LogOut} label="تسجيل الخروج" onClick={signOut} />
            </div>
          </header>
          <main id="main" ref={main} tabIndex={-1}>
            {screen}
          </main>
        </div>
      </div>
      {asking ? <AskDialog o={asking.o} done={asking.done} /> : null}
      <div className="a-toasts" role="status" aria-live="polite" popover="manual" ref={(el) => {
        // Re-shown on every change so it stays above any open dialog.
        if (!el) return
        if (el.matches(':popover-open')) el.hidePopover()
        if (toasts.length) el.showPopover()
      }}>
        {toasts.map((t) => (
          <p key={t.id} className={`is-${t.tone}`}>
            {t.text}
            <button type="button" aria-label="إخفاء الرسالة" onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}>
              <X size={16} aria-hidden="true" />
            </button>
          </p>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export default function Admin() {
  const [session, setSession] = useState<Session | null>()
  const [problem, setProblem] = useState('')
  useEffect(() => {
    api.auth.me().then(setSession, (e) => {
      const err = toApiError(e)
      if (err.status !== 401) setProblem(err.message)
      setSession(null)
    })
  }, [])
  const signOut = async () => {
    await api.auth.logout().catch(() => null)
    setSession(null)
    go('/')
  }
  if (session === undefined)
    return (
      <div className="a-boot" role="status">
        <PanelsTopLeft size={28} strokeWidth={1.5} aria-hidden="true" />
        <span className="sr-only">جارٍ فتح اللوحة…</span>
      </div>
    )
  return session ? <Shell key={session.user.id} session={session} signOut={signOut} /> : <Login onIn={setSession} problem={problem} />
}
