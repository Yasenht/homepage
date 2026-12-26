import type { Action, ContentType, Grants, Module, Role, Scope, User } from './types'

const CONTENT: ContentType[] = ['news', 'posts', 'projects', 'pages', 'documents']
const FULL: Action[] = ['view', 'create', 'edit', 'delete', 'restore', 'review', 'approve', 'publish', 'schedule', 'archive', 'export', 'purge']

/** Actions that mean something for each module; the matrix shows only these. */
export const MODULE_ACTIONS: Record<Module, Action[]> = {
  news: FULL,
  posts: FULL,
  projects: FULL,
  pages: FULL,
  documents: FULL,
  home: ['view', 'edit', 'publish'],
  menus: ['view', 'edit'],
  media: ['view', 'create', 'edit', 'delete'],
  messages: ['view', 'edit', 'export', 'delete'],
  taxonomies: ['view', 'create', 'edit', 'delete'],
  branches: ['view', 'create', 'edit', 'delete'],
  users: ['view', 'create', 'edit', 'delete'],
  roles: ['view', 'create', 'edit', 'delete'],
  settings: ['view', 'edit'],
  activity: ['view', 'export'],
}
/** Deleting for good: only the system administrator has it until somebody grants it. */
export const isFinal = (m: Module, a: Action) => a === 'purge' || (a === 'delete' && (m === 'messages' || m === 'users'))
/** The server refuses permissions it does not know, so the final ones are offered only once its system administrator has them. */
export const actionsOf = (m: Module, roles: Role[]) => {
  const admin = roles.find((r) => r.id === 'sysadmin')?.grants[m]
  return MODULE_ACTIONS[m].filter((a) => !isFinal(m, a) || !!admin?.[a])
}
/** Modules whose records have an owner and a department. */
export const SCOPED: Module[] = [...CONTENT, 'messages']

function grant(...rows: [Module | Module[], Action[] | '*', Scope?][]): Grants {
  const g: Grants = {}
  for (const [mods, actions, scope = 'all'] of rows) {
    for (const m of Array.isArray(mods) ? mods : [mods]) {
      const list = actions === '*' ? MODULE_ACTIONS[m].filter((a) => !isFinal(m, a)) : actions
      g[m] = { ...g[m], ...Object.fromEntries(list.map((a) => [a, scope])) }
    }
  }
  return g
}

const ALL = Object.keys(MODULE_ACTIONS) as Module[]

export const DEFAULT_ROLES: Role[] = [
  {
    id: 'sysadmin',
    name: 'مدير النظام',
    description: 'يدير الحسابات والأدوار والصلاحيات والإعدادات وكل وحدات النظام.',
    system: true,
    grants: Object.fromEntries(ALL.map((m) => [m, Object.fromEntries(MODULE_ACTIONS[m].map((a) => [a, 'all']))])),
  },
  {
    id: 'siteadmin',
    name: 'مدير الموقع',
    description: 'يدير محتوى الموقع وأقسام الصفحة الرئيسية ويشرف على النشر.',
    system: true,
    grants: grant([[...CONTENT, 'home', 'menus', 'media', 'taxonomies', 'branches', 'messages', 'activity'], '*'], ['settings', ['view']]),
  },
  {
    id: 'chief',
    name: 'رئيس التحرير',
    description: 'يراجع المحتوى ويعيده بملاحظات أو يعتمده وينشره ويجدوله.',
    system: true,
    grants: grant(
      [CONTENT, ['view', 'edit', 'review', 'approve', 'publish', 'schedule', 'archive', 'export']],
      ['home', '*'],
      ['media', ['view', 'create', 'edit']],
      [['taxonomies', 'branches'], ['view', 'create', 'edit']],
      ['activity', ['view']],
    ),
  },
  {
    id: 'news',
    name: 'محرر أخبار',
    description: 'ينشئ الأخبار ويعدّل ما أُسند إليه ثم يرسله إلى المراجعة.',
    system: true,
    grants: grant(['news', ['view', 'create', 'edit', 'delete', 'restore'], 'own'], ['media', ['view', 'create']], ['taxonomies', ['view']]),
  },
  {
    id: 'posts',
    name: 'محرر منشورات',
    description: 'ينشئ منشورات إدارته ويعدّل ما أُسند إليه ثم يرسله إلى المراجعة.',
    system: true,
    grants: grant(
      ['posts', ['view'], 'department'],
      ['posts', ['create', 'edit', 'delete', 'restore'], 'own'],
      ['media', ['view', 'create']],
      ['taxonomies', ['view']],
    ),
  },
  {
    id: 'projects',
    name: 'مسؤول مشاريع',
    description: 'يحدّث المشاريع ومراحلها ونسب الإنجاز ومرفقاتها.',
    system: true,
    grants: grant(
      ['projects', ['view', 'export']],
      ['projects', ['create', 'edit'], 'department'],
      ['media', ['view', 'create']],
      ['taxonomies', ['view']],
    ),
  },
  {
    id: 'pages',
    name: 'محرر صفحات',
    description: 'يعدّل الصفحات والأقسام المسندة إليه ويرسلها إلى المراجعة.',
    system: true,
    grants: grant(['pages', ['view']], ['pages', ['edit'], 'own'], ['home', ['view', 'edit']], ['media', ['view', 'create']], ['taxonomies', ['view']]),
  },
  {
    id: 'media',
    name: 'مسؤول وسائط',
    description: 'يرفع الوسائط وينظمها ويدير بياناتها.',
    system: true,
    grants: grant(['media', '*']),
  },
  {
    id: 'comms',
    name: 'مسؤول تواصل',
    description: 'يتابع الرسائل والشكاوى ضمن نطاق إدارته.',
    system: true,
    grants: grant(['messages', '*', 'department']),
  },
  {
    id: 'viewer',
    name: 'مشاهد',
    description: 'يطّلع على البيانات والتقارير المصرح بها دون تعديل.',
    system: true,
    grants: grant([CONTENT, ['view', 'export']], ['activity', ['view']]),
  },
]

export function effectiveGrants(role: Role, user: User): Grants {
  const g: Grants = structuredClone(role.grants)
  for (const o of user.overrides) {
    const m = { ...g[o.module] }
    if (o.scope === 'none') delete m[o.action]
    else m[o.action] = o.scope
    g[o.module] = m
  }
  return g
}

export interface Owned {
  ownerId?: string
  assigneeIds?: string[]
  assigneeId?: string
  departmentId?: string
}

/** Denies by default. Without a record it answers "can this user do it to anything at all?". */
export function allows(grants: Grants, user: User, module: Module, action: Action, record?: Owned): boolean {
  const scope = grants[module]?.[action]
  if (!scope) return false
  if (!record || scope === 'all') return true
  const own = record.ownerId === user.id || record.assigneeId === user.id || !!record.assigneeIds?.includes(user.id)
  if (own) return true
  return scope === 'department' && !!record.departmentId && record.departmentId === user.departmentId
}
