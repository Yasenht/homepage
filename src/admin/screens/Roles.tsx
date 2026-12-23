import { useState } from 'react'
import { Plus } from 'lucide-react'
import { api } from '../../cms/api'
import { setQuery, toApiError, useQuery, useRoute } from '../../cms/hooks'
import { ACTION, MODULE, SCOPE } from '../../cms/labels'
import { MODULE_ACTIONS, SCOPED } from '../../cms/permissions'
import type { Action, Grants, Module, Role, Scope } from '../../cms/types'
import { useAdmin } from '../ctx'
import { Btn, Failed, FilterSelect, Head, Panel, Skeleton, TextField } from '../ui'

const MODULES = Object.keys(MODULE) as Module[]
const ACTIONS = Object.keys(ACTION) as Action[]

function Matrix({ grants, set, disabled }: { grants: Grants; set: (g: Grants) => void; disabled: boolean }) {
  const change = (m: Module, a: Action, v: string) => {
    const row = { ...grants[m] }
    if (v) row[a] = v as Scope
    else delete row[a]
    // Every other action is useless without being able to see the module.
    if (v && a !== 'view' && !row.view) row.view = v as Scope
    set({ ...grants, [m]: a === 'view' && !v ? {} : row })
  }
  return (
    <div className="a-tablewrap" tabIndex={0} role="region" aria-label="جدول الصلاحيات">
      <table className="a-matrix">
        <thead>
          <tr>
            <th scope="col">القسم</th>
            {ACTIONS.map((a) => (
              <th key={a} scope="col">
                {ACTION[a]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {MODULES.map((m) => (
            <tr key={m}>
              <th scope="row">{MODULE[m]}</th>
              {ACTIONS.map((a) => {
                if (!MODULE_ACTIONS[m].includes(a)) return <td key={a} className="is-none" />
                const v = grants[m]?.[a] ?? ''
                const label = `${ACTION[a]} في ${MODULE[m]}`
                return (
                  <td key={a}>
                    {SCOPED.includes(m) ? (
                      <select aria-label={label} disabled={disabled} className={v ? 'is-on' : ''} value={v} onChange={(e) => change(m, a, e.target.value)}>
                        <option value="">لا</option>
                        {Object.entries(SCOPE).map(([k, l]) => (
                          <option key={k} value={k}>
                            {l}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input type="checkbox" aria-label={label} disabled={disabled} checked={!!v} onChange={(e) => change(m, a, e.target.checked ? 'all' : '')} />
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Edit({ role, onDone }: { role: Role; onDone: (id?: string) => void }) {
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
        {mayEdit ? (
          <div className="a-actions">
            <Btn tone="main" busy={busy} disabled={!dirty && !!role.id} onClick={save}>
              احفظ الدور
            </Btn>
            {dirty && role.id ? <Btn onClick={() => setV(role)}>تراجع</Btn> : null}
            {role.id && !role.system && can('roles', 'delete') ? (
              <Btn tone="danger" onClick={remove}>
                حذف الدور
              </Btn>
            ) : null}
          </div>
        ) : null}
      </Panel>
      <Panel flush>
        <Matrix grants={v.grants} set={(grants) => setV({ ...v, grants })} disabled={!mayEdit} />
      </Panel>
      <p className="a-soft">«ما يخصه»: ما أنشأه أو أُسند إليه. «إدارته»: محتوى إدارته كلها. ما لم يُمنح فهو ممنوع.</p>
    </>
  )
}

export function Roles() {
  const { can } = useAdmin()
  const picked = useRoute().query.get('role') ?? ''
  const { data, error, reload } = useQuery(api.roles.list, 'roles')
  if (error) return <Failed error={error} retry={reload} />
  if (!data) return <Skeleton rows={8} />
  const blank: Role = { id: '', name: '', description: '', system: false, grants: {} }
  const role = picked === 'new' ? blank : (data.find((r) => r.id === picked) ?? data[0])
  return (
    <>
      <Head title="الأدوار والصلاحيات" lead="كل دور يحدد ما يراه صاحبه وما يستطيع فعله، وعلى أي محتوى.">
        <FilterSelect label="الدور" value={role.id} onChange={(r) => setQuery({ role: r })} options={[...(role.id ? [] : ([['', 'دور جديد']] as [string, string][])), ...data.map((r): [string, string] => [r.id, r.name])]} />
        {can('roles', 'create') ? (
          <Btn icon={Plus} onClick={() => setQuery({ role: 'new' })}>
            دور جديد
          </Btn>
        ) : null}
      </Head>
      <Edit
        key={`${role.id}/${JSON.stringify(role)}`}
        role={role}
        onDone={(id) => {
          setQuery({ role: id ?? '' })
          void reload()
        }}
      />
    </>
  )
}
