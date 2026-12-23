import { useState, type FormEvent } from 'react'
import { api } from '../../cms/api'
import { fmtAgo } from '../../cms/format'
import { toApiError, useQuery } from '../../cms/hooks'
import { useAdmin } from '../ctx'
import { Badge, Btn, Head, Panel, TextField, Toggle } from '../ui'

export function Profile({ signOut }: { signOut: () => void }) {
  const { session, termName, toast } = useAdmin()
  const { user, role } = session
  const [two, setTwo] = useState(user.twoFactor)
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [bad, setBad] = useState<{ current?: string; next?: string }>({})
  const [busy, setBusy] = useState(false)
  const sessions = useQuery(api.auth.sessions, 'sessions')
  const change = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setBad({})
    try {
      await api.auth.password(cur, next)
      setCur('')
      setNext('')
      toast('تغيّرت كلمة المرور')
    } catch (x) {
      const err = toApiError(x)
      setBad(err.fields.current || err.fields.next ? err.fields : { next: err.message })
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Head title="حسابي">
        <Btn onClick={signOut}>تسجيل الخروج</Btn>
      </Head>
      <div className="a-cols is-even">
        <div>
          <Panel>
            <dl className="a-meta">
              <dt>الاسم</dt>
              <dd>{user.name}</dd>
              <dt>البريد</dt>
              <dd>
                <bdi>{user.email}</bdi>
              </dd>
              <dt>الدور</dt>
              <dd>{role.name}</dd>
              <dt>الإدارة</dt>
              <dd>{termName(user.departmentId) || 'غير محددة'}</dd>
            </dl>
            <p className="a-soft">لتعديل هذه البيانات تواصل مع مدير النظام.</p>
          </Panel>
          <Panel title="الأجهزة المتصلة" flush>
            <ul className="a-rows">
              {sessions.data?.map((s) => (
                <li key={s.id}>
                  <div>
                    <strong>{s.device}</strong>
                    <small>{fmtAgo(s.lastSeen)}</small>
                  </div>
                  {s.current ? (
                    <Badge tone="ok">الحالي</Badge>
                  ) : (
                    <Btn
                      small
                      onClick={async () => {
                        await api.auth.endSession(s.id).catch((e) => toast(toApiError(e).message, 'bad'))
                        void sessions.reload()
                      }}
                    >
                      إنهاء الجلسة
                    </Btn>
                  )}
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <div>
          <Panel title="كلمة المرور">
            <form onSubmit={change}>
              <TextField label="الحالية" type="password" dir="ltr" autoComplete="current-password" required value={cur} onChange={setCur} error={bad.current} />
              <TextField label="الجديدة" type="password" dir="ltr" autoComplete="new-password" required value={next} onChange={setNext} error={bad.next} hint="12 حرفًا على الأقل" />
              <Btn type="submit" tone="main" busy={busy}>
                غيّر كلمة المرور
              </Btn>
            </form>
          </Panel>
          <Panel title="الدخول بخطوتين">
            <Toggle
              label="طلب رمز يصل إلى بريدك عند الدخول"
              checked={two}
              onChange={async (v) => {
                try {
                  await api.auth.twoFactor(v)
                  setTwo(v)
                  toast(v ? 'فُعّل الدخول بخطوتين' : 'أُوقف الدخول بخطوتين')
                } catch (e) {
                  toast(toApiError(e).message, 'bad')
                }
              }}
            />
          </Panel>
        </div>
      </div>
    </>
  )
}
