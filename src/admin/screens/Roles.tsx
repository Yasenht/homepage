import { useId, useState } from 'react'
import { ChevronDown, Plus } from 'lucide-react'
import { api } from '../../cms/api'
import { setQuery, toApiError, useQuery, useRoute } from '../../cms/hooks'
import { ACTION, MODULE, SCOPE } from '../../cms/labels'
import { OLD_POSTS } from '../../cms/news'
import { actionsOf, isFinal, SCOPED } from '../../cms/permissions'
import type { Action, Grants, Module, Role, Scope } from '../../cms/types'
import { useAdmin } from '../ctx'
import { Badge, Btn, Failed, FilterSelect, Head, Panel, Skeleton, TextField, Toggle } from '../ui'

const GROUPS: [string, Module[]][] = [
  ['المحتوى', ['news', 'projects', 'pages', 'documents']],
  ['الموقع', ['home', 'menus', 'media', 'taxonomies', 'branches']],
  ['التواصل والنظام', ['messages', 'users', 'roles', 'settings', 'activity']],
]

const READ: Action[] = ['view', 'export']
const WRITE: Action[] = [...READ, 'create', 'edit', 'delete', 'restore']
const LEVELS: { name: string; hint: string; actions: Action[] }[] = [
  { name: 'لا وصول', hint: 'القسم لا يظهر له', actions: [] },
  { name: 'اطلاع', hint: 'يعرض ويصدّر فقط', actions: READ },
  { name: 'كتابة', hint: 'ينشئ ويعدّل ويحذف', actions: WRITE },
  { name: 'كتابة ونشر', hint: 'يراجع ويعتمد وينشر أيضًا', actions: (Object.keys(ACTION) as Action[]).filter((a) => a !== 'purge') },
]
const WIDTH: Scope[] = ['own', 'department', 'all']
const SCOPE_OPTIONS = WIDTH.map((k): [Scope, string] => [k, SCOPE[k]])

/** The levels that differ for this module, each with the actions it grants there. */
const levelsOf = (m: Module, offered: Action[]) =>
  LEVELS.map((l) => ({ ...l, actions: l.actions.filter((a) => offered.includes(a) && !isFinal(m, a)) })).filter((l, i, all) => !i || l.actions.length > all[i - 1].actions.length)

/** Exporting and deleting for good are left out of the comparison and named beside the level instead. */
const same = (m: Module, a: Action[], b: Action[]) => {
  const key = (x: Action[]) => x.filter((k) => k !== 'export' && !isFinal(m, k)).sort().join()
  return key(a) === key(b) && !a.length === !b.length
}

/** One choice out of a few, as native radios drawn as a segmented control. */
function Segments<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T | null; options: [T, string][]; onChange: (v: T) => void; disabled: boolean }) {
  const name = useId()
  return (
    <div className="a-seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text], i) => (
        <label key={v} className={i ? '' : 'is-off'}>
          <input type="radio" name={name} checked={v === value} disabled={disabled} onChange={() => onChange(v)} />
          <span>{text}</span>
        </label>
      ))}
    </div>
  )
}

function ModuleRow({ m, actions, row, set, disabled }: { m: Module; actions: Action[]; row: Partial<Record<Action, Scope>>; set: (row: Partial<Record<Action, Scope>>) => void; disabled: boolean }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const scoped = SCOPED.includes(m)
  const granted = actions.filter((a) => row[a])
  const levels = levelsOf(m, actions)
  const level = levels.find((l) => same(m, l.actions, granted))
  const scopes = WIDTH.filter((s) => granted.some((a) => row[a] === s))
  const fill = (list: Action[], s: Scope) => set(Object.fromEntries(list.map((a) => [a, s])))
  const change = (a: Action, v: Scope | '') => {
    const next = { ...row }
    if (v) next[a] = v
    else delete next[a]
    // Every other action is useless without being able to see the module.
    if (v && a !== 'view' && !next.view) next.view = v
    set(a === 'view' && !v ? {} : next)
  }
  const note = !level ? granted.map((a) => ACTION[a]).join('، ') : [
        granted.length && actions.includes('export') && !row.export ? 'بلا تصدير' : '',
        granted.some((a) => isFinal(m, a)) ? 'مع الحذف النهائي' : '',
      ]
        .filter(Boolean)
        .join('، ')
  return (
    <div className="a-perm">
      <h3 id={`${id}-t`}>{MODULE[m]}</h3>
      <div className="a-perm-level">
        <Segments
          label={`مستوى الوصول إلى ${MODULE[m]}`}
          value={level?.name ?? null}
          options={levels.map((l) => [l.name, l.name])}
          disabled={disabled}
          // A new level never reaches further than the narrowest scope already given.
          onChange={(name) => fill(levels.find((l) => l.name === name)!.actions, scoped ? (scopes[0] ?? 'own') : 'all')}
        />
        {note ? (
          <p>
            {level ? null : <Badge tone="info">مخصص</Badge>} {note}
          </p>
        ) : null}
      </div>
      {scoped && granted.length ? (
        <label className="a-filter a-perm-scope">
          <span className="sr-only">على أي محتوى في {MODULE[m]}</span>
          <select value={scopes.length > 1 ? '' : scopes[0]} disabled={disabled} onChange={(e) => fill(granted, e.target.value as Scope)}>
            {scopes.length > 1 ? (
              <option value="" disabled>
                نطاق مختلط
              </option>
            ) : null}
            {SCOPE_OPTIONS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <button type="button" className="a-perm-more" aria-expanded={open} aria-controls={`${id}-d`} aria-label={`تفصيل ${MODULE[m]}`} onClick={() => setOpen(!open)}>
        تفصيل
        <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <div id={`${id}-d`} className="a-perm-detail" role="group" aria-labelledby={`${id}-t`} hidden={!open}>
        {open
          ? actions.map((a) =>
              scoped ? (
                <div key={a} className="a-perm-action">
                  <span aria-hidden="true">{ACTION[a]}</span>
                  <Segments label={`${ACTION[a]} في ${MODULE[m]}`} value={row[a] ?? ''} options={[['', 'لا'], ...SCOPE_OPTIONS]} disabled={disabled} onChange={(v) => change(a, v)} />
                </div>
              ) : (
                <Toggle key={a} label={ACTION[a]} checked={!!row[a]} disabled={disabled} onChange={(on) => change(a, on ? 'all' : '')} />
              ),
            )
          : null}
      </div>
    </div>
  )
}

function Permissions({ roles, grants, set, disabled }: { roles: Role[]; grants: Grants; set: (g: Grants) => void; disabled: boolean }) {
  return (
    <>
      <Panel>
        <dl className="a-perm-key">
          {LEVELS.map((l) => (
            <div key={l.name}>
              <dt>{l.name}</dt>
              <dd>{l.hint}</dd>
            </div>
          ))}
        </dl>
        <p className="a-soft">القائمة بجانب المستوى تحدد المحتوى الذي يشمله. «ما يخصه»: ما أنشأه أو أُسند إليه. «إدارته»: محتوى إدارته كلها.</p>
      </Panel>
      {GROUPS.map(([title, modules]) => (
        <Panel key={title} title={title} flush>
          {modules.map((m) => (
            <ModuleRow key={m} m={m} actions={actionsOf(m, roles)} row={grants[m] ?? {}} set={(row) => set({ ...grants, [m]: row })} disabled={disabled} />
          ))}
        </Panel>
      ))}
    </>
  )
}

function Edit({ role, roles, onDone }: { role: Role; roles: Role[]; onDone: (id?: string) => void }) {
  const { can, ask, toast } = useAdmin()
  const [v, setV] = useState(role)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const fixed = role.id === 'sysadmin'
  const mayEdit = !fixed && can('roles', role.id ? 'edit' : 'create')
  const dirty = JSON.stringify(v) !== JSON.stringify(role)
  const save = async () => {
    setBusy(true)
    setError('')
    try {
      const out = await api.roles.save(role.id ? v : { name: v.name, description: v.description, grants: v.grants })
      toast('حُفظ الدور، ويسري على أصحابه من طلبهم التالي')
      onDone(out.id)
    } catch (e) {
      const x = toApiError(e)
      setError(x.fields.name ?? x.message)
      setBusy(false)
    }
  }
  const remove = async () => {
    if (!(await ask({ title: `حذف دور «${role.name}»؟`, confirm: 'احذف', danger: true }))) return
    try {
      await api.roles.remove(role.id)
      toast('حُذف الدور')
      onDone('sysadmin')
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    }
  }
  return (
    <>
      <Panel>
        <fieldset disabled={!mayEdit} className="a-plain">
          <div className="a-grid">
            <TextField label="اسم الدور" value={v.name} onChange={(name) => setV({ ...v, name })} error={error} />
            <TextField label="الوصف" value={v.description} onChange={(description) => setV({ ...v, description })} />
          </div>
        </fieldset>
        {fixed ? <p className="a-soft">صلاحيات مدير النظام ثابتة حتى لا يفقد الجميع الوصول إلى اللوحة.</p> : null}
        {mayEdit && role.id && !role.system && can('roles', 'delete') ? (
          <Btn tone="danger" onClick={remove}>
            حذف الدور
          </Btn>
        ) : null}
      </Panel>
      <Permissions roles={roles} grants={v.grants} set={(grants) => setV({ ...v, grants })} disabled={!mayEdit} />
      {mayEdit && (dirty || !role.id) ? (
        <div className="a-savebar">
          <p role="status">{error || (role.id ? 'لديك تغييرات لم تُحفظ' : 'دور جديد لم يُحفظ')}</p>
          <div className="a-actions">
            {dirty ? <Btn onClick={() => setV(role)}>تراجع</Btn> : null}
            <Btn tone="main" busy={busy} onClick={save}>
              احفظ الدور
            </Btn>
          </div>
        </div>
      ) : null}
    </>
  )
}

export function Roles() {
  const { can } = useAdmin()
  const picked = useRoute().query.get('role') ?? ''
  const { data, error, reload } = useQuery(api.roles.list, 'roles')
  if (error) return <Failed error={error} retry={reload} />
  if (!data) return <Skeleton rows={8} />
  const roles = data.filter((r) => r.id !== OLD_POSTS)
  const blank: Role = { id: '', name: '', description: '', system: false, grants: {} }
  const role = picked === 'new' ? blank : (roles.find((r) => r.id === picked) ?? roles[0])
  return (
    <>
      <Head title="الأدوار والصلاحيات" lead="كل دور يحدد ما يراه صاحبه وما يستطيع فعله، وعلى أي محتوى.">
        <FilterSelect label="الدور" value={role.id} onChange={(r) => setQuery({ role: r })} options={[...(role.id ? [] : ([['', 'دور جديد']] as [string, string][])), ...roles.map((r): [string, string] => [r.id, r.name])]} />
        {can('roles', 'create') ? (
          <Btn icon={Plus} onClick={() => setQuery({ role: 'new' })}>
            دور جديد
          </Btn>
        ) : null}
      </Head>
      <Edit
        key={`${role.id}/${JSON.stringify(role)}`}
        role={role}
        roles={roles}
        onDone={(id) => {
          setQuery({ role: id ?? '' })
          void reload()
        }}
      />
    </>
  )
}
