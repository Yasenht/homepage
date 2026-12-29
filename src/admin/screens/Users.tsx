import { useState } from 'react'
import { Copy, MoreHorizontal, Pencil, Plus, Trash2, UserCheck, UserX, KeyRound } from 'lucide-react'
import { api } from '../../cms/api'
import { fmtAgo } from '../../cms/format'
import { toApiError, useQuery } from '../../cms/hooks'
import type { ApiError } from '../../cms/http'
import { ACTION, MODULE, SCOPE } from '../../cms/labels'
import { OLD_POSTS } from '../../cms/news'
import { actionsOf } from '../../cms/permissions'
import type { Action, Module, Override, Role, User } from '../../cms/types'
import { useAdmin } from '../ctx'
import { Badge, Btn, Dialog, Failed, Head, IconBtn, MoreMenu, Panel, SelectField, Skeleton, TextField } from '../ui'

type Handover = { user: User; temporaryPassword: string }

/** The server shows a temporary password once, so this is the only chance to copy it. */
function TemporaryPassword({ h, onClose }: { h: Handover; onClose: () => void }) {
  const { toast } = useAdmin()
  const copy = async () => {
    const text = `رابط اللوحة: ${location.origin}/admin/\nالبريد: ${h.user.email}\nكلمة المرور المؤقتة: ${h.temporaryPassword}`
    try {
      await navigator.clipboard.writeText(text)
      toast('نُسخت بيانات الدخول')
    } catch {
      toast('تعذر النسخ. حدد الكلمة وانسخها يدويًا.', 'bad')
    }
  }
  return (
    <Dialog
      title="كلمة المرور المؤقتة"
      onClose={onClose}
      foot={
        <>
          <Btn tone="main" icon={Copy} onClick={copy}>
            انسخ بيانات الدخول
          </Btn>
          <Btn onClick={onClose}>تم</Btn>
        </>
      }
    >
      <p>سلّمها إلى {h.user.name}. لن تظهر مرة أخرى بعد إغلاق هذه النافذة.</p>
      <p className="a-secret">
        <bdi dir="ltr">{h.temporaryPassword}</bdi>
      </p>
      <p className="a-soft">
        تعمل لمدة 48 ساعة. عند أول دخول يصل رمز إلى <bdi>{h.user.email}</bdi>، ثم يختار صاحب الحساب كلمة مرور خاصة به.
      </p>
    </Dialog>
  )
}

function Edit({ u, roles, onClose, onDone }: { u: Partial<User>; roles: Role[]; onClose: () => void; onDone: (h?: Handover) => void }) {
  const { terms, toast, refreshShared, session } = useAdmin()
  const [v, setV] = useState<Partial<User>>({ name: '', email: '', roleId: '', departmentId: '', overrides: [], ...u })
  const [error, setError] = useState<ApiError>()
  const [busy, setBusy] = useState(false)
  const ov = v.overrides ?? []
  const edit = (i: number, x: Partial<Override>) => setV({ ...v, overrides: ov.map((o, k) => (k === i ? { ...o, ...x } : o)) })
  const noReason = ov.some((o) => !o.reason.trim())
  const save = async () => {
    setBusy(true)
    try {
      const made = u.id ? void (await api.users.save(v)) : await api.users.create(v)
      toast(u.id ? 'حُفظ الحساب' : 'أُنشئ الحساب')
      refreshShared()
      onDone(made)
      onClose()
    } catch (e) {
      setError(toApiError(e))
      setBusy(false)
    }
  }
  const er = error?.fields ?? {}
  return (
    <Dialog
      title={u.id ? `حساب ${u.name}` : 'حساب جديد'}
      size="wide"
      onClose={onClose}
      foot={
        <>
          <Btn tone="main" busy={busy} disabled={noReason} onClick={save}>
            {u.id ? 'احفظ الحساب' : 'أنشئ الحساب'}
          </Btn>
          <Btn onClick={onClose}>إلغاء</Btn>
          {error && !Object.keys(er).length ? (
            <p className="a-field-error" role="alert">
              {error.message}
            </p>
          ) : null}
        </>
      }
    >
      <div className="a-grid">
        <TextField label="الاسم الكامل" value={v.name ?? ''} onChange={(name) => setV({ ...v, name })} error={er.name} />
        <TextField label="البريد الإلكتروني" type="email" dir="ltr" value={v.email ?? ''} onChange={(email) => setV({ ...v, email })} error={er.email} hint={u.id ? undefined : 'يصله رمز التحقق عند أول دخول، فتأكد من صحته.'} />
        <SelectField
          label="الدور"
          empty="اختر الدور"
          disabled={u.id === session.user.id}
          value={v.roleId ?? ''}
          onChange={(roleId) => setV({ ...v, roleId })}
          options={roles.filter((r) => r.id !== OLD_POSTS || r.id === u.roleId).map((r) => [r.id, r.name])}
          error={er.roleId}
          hint={roles.find((r) => r.id === v.roleId)?.description}
        />
        <SelectField label="الإدارة" empty="بدون إدارة" value={v.departmentId ?? ''} onChange={(departmentId) => setV({ ...v, departmentId })} options={terms.filter((t) => t.kind === 'department').map((t) => [t.id, t.name])} />
      </div>
      <h3 className="a-h3">استثناءات من الدور</h3>
      <p className="a-soft">تضيف صلاحية لهذا الشخص أو تمنعها عنه دون تغيير دوره. يُسجّل السبب في سجل النشاط.</p>
      {ov.map((o, i) => (
        <div key={i} className="a-line">
          <SelectField label="القسم" value={o.module} onChange={(m) => edit(i, { module: m as Module, action: actionsOf(m as Module, roles)[0] })} options={Object.entries(MODULE)} />
          <SelectField label="الإجراء" value={o.action} onChange={(a) => edit(i, { action: a as Action })} options={actionsOf(o.module, roles).map((a) => [a, ACTION[a]])} />
          <SelectField label="النطاق" value={o.scope} onChange={(s) => edit(i, { scope: s as Override['scope'] })} options={[['none', 'ممنوع'], ...Object.entries(SCOPE)]} />
          <TextField label="السبب" value={o.reason} onChange={(reason) => edit(i, { reason })} error={o.reason.trim() ? undefined : 'اكتب السبب.'} />
          <IconBtn icon={Trash2} label="حذف الاستثناء" onClick={() => setV({ ...v, overrides: ov.filter((_, k) => k !== i) })} />
        </div>
      ))}
      <Btn small icon={Plus} onClick={() => setV({ ...v, overrides: [...ov, { module: 'news', action: 'view', scope: 'all', reason: '' }] })}>
        أضف استثناء
      </Btn>
    </Dialog>
  )
}

export function Users() {
  const { can, terms, ask, toast, session, refreshShared } = useAdmin()
  const { data, error, reload } = useQuery(async () => {
    const [users, roles] = await Promise.all([api.users.list(), api.roles.list().catch(() => [] as Role[])])
    return { users, roles }
  }, 'users')
  const [edit, setEdit] = useState<Partial<User>>()
  const [handover, setHandover] = useState<Handover>()
  const mayEdit = can('users', 'edit')
  const mayRemove = can('users', 'delete')
  const toggle = async (u: User) => {
    if (u.active && !(await ask({ title: `إيقاف حساب ${u.name}؟`, body: 'سيخرج من كل أجهزته ولن يستطيع الدخول. محتواه يبقى كما هو.', confirm: 'أوقف الحساب', danger: true }))) return
    try {
      await api.users.save({ id: u.id, active: !u.active })
      toast(u.active ? 'أُوقف الحساب' : 'فُعّل الحساب')
      void reload()
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    }
  }
  const remove = async (u: User) => {
    if (!(await ask({ title: `حذف حساب ${u.name}؟`, body: 'لا يمكن استرجاعه. سيخرج من كل أجهزته، ويبقى اسمه على ما كتبه وفي سجل النشاط. لمنعه من الدخول مؤقتًا أوقف الحساب.', confirm: 'احذف نهائيًا', danger: true }))) return
    try {
      await api.users.remove(u.id)
      toast('حُذف الحساب')
      refreshShared()
      void reload()
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    }
  }
  const reset = async (u: User) => {
    try {
      await api.users.sendReset(u.id)
      toast('أُرسل رابط الاستعادة')
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    }
  }
  const reissue = async (user: User) => {
    try {
      setHandover({ user, ...(await api.users.temporaryPassword(user.id)) })
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    }
  }
  return (
    <>
      <Head title="المستخدمون">
        {can('users', 'create') ? (
          <Btn tone="main" icon={Plus} onClick={() => setEdit({})}>
            حساب جديد
          </Btn>
        ) : null}
      </Head>
      <Panel flush>
        {error ? (
          <Failed error={error} retry={reload} />
        ) : !data ? (
          <Skeleton />
        ) : (
          <div className="a-tablewrap">
            <table className="a-table">
              <thead>
                <tr>
                  <th scope="col">الاسم</th>
                  <th scope="col">الدور</th>
                  <th scope="col">الإدارة</th>
                  <th scope="col">الحالة</th>
                  <th scope="col">آخر دخول</th>
                  <th scope="col">
                    <span className="sr-only">إجراءات</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <th scope="row">
                      {mayEdit ? (
                        <button type="button" className="a-linkish" onClick={() => setEdit(u)}>
                          {u.name}
                        </button>
                      ) : (
                        u.name
                      )}
                      <small>
                        <bdi>{u.email}</bdi>
                      </small>
                    </th>
                    <td data-label="الدور">
                      {data.roles.find((r) => r.id === u.roleId)?.name}
                      {u.overrides.length ? <small className="a-soft"> مع استثناءات</small> : null}
                    </td>
                    <td data-label="الإدارة">{terms.find((t) => t.id === u.departmentId)?.name}</td>
                    <td data-label="الحالة">
                      <span className="a-badges">
                        {u.active && u.pending ? <Badge tone="warn">بانتظار التحقق</Badge> : <Badge tone={u.active ? 'ok' : 'bad'}>{u.active ? 'نشط' : 'موقوف'}</Badge>}
                        {u.twoFactor ? <Badge tone="info">بخطوتين</Badge> : null}
                      </span>
                    </td>
                    <td data-label="آخر دخول">{fmtAgo(u.lastSeen)}</td>
                    <td className="is-end">
                      {mayEdit || (mayRemove && u.id !== session.user.id) ? (
                        <MoreMenu
                          label={`إجراءات ${u.name}`}
                          icon={MoreHorizontal}
                          items={[
                            mayEdit && { label: 'تعديل', icon: Pencil, onClick: () => setEdit(u) },
                            mayEdit && u.active && (u.pending ? { label: 'كلمة مرور مؤقتة جديدة', icon: KeyRound, onClick: () => reissue(u) } : { label: 'إرسال رابط استعادة', icon: KeyRound, onClick: () => reset(u) }),
                            mayEdit && u.id !== session.user.id && { label: u.active ? 'إيقاف الحساب' : 'تفعيل الحساب', icon: u.active ? UserX : UserCheck, danger: u.active, onClick: () => toggle(u) },
                            mayRemove && u.id !== session.user.id && { label: 'حذف الحساب', icon: Trash2, danger: true, onClick: () => remove(u) },
                          ]}
                        />
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {edit ? <Edit u={edit} roles={data?.roles ?? []} onClose={() => setEdit(undefined)} onDone={(h) => (setHandover(h), void reload())} /> : null}
      {handover ? <TemporaryPassword h={handover} onClose={() => setHandover(undefined)} /> : null}
    </>
  )
}
