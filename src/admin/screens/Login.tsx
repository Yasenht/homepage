import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../cms/api'
import { readRoute, toApiError } from '../../cms/hooks'
import { IS_DEMO } from '../../cms/http'
import { DEFAULT_ROLES } from '../../cms/permissions'
import type { Session } from '../../cms/types'
import { Btn, TextField } from '../ui'

type Step = 'in' | 'code' | 'forgot' | 'sent' | 'reset' | 'changed'
const TITLE: Record<Step, string> = {
  in: 'تسجيل الدخول',
  code: 'رمز التحقق',
  forgot: 'استعادة كلمة المرور',
  sent: 'راجع بريدك',
  reset: 'كلمة مرور جديدة',
  changed: 'تغيّرت كلمة المرور',
}

export function Login({ onIn, problem }: { onIn: (s: Session) => void; problem: string }) {
  const token = readRoute().query.get('reset') ?? ''
  const [step, setStep] = useState<Step>(token ? 'reset' : 'in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [challenge, setChallenge] = useState('')
  const [error, setError] = useState(problem)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    document.title = `${TITLE[step]} | لوحة إدارة الموقع`
  }, [step])

  const run = (fn: () => Promise<void>) => async (e?: FormEvent) => {
    e?.preventDefault()
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (x) {
      setError(toApiError(x).message)
    } finally {
      setBusy(false)
    }
  }
  const signIn = async (mail: string, pass: string) => {
    const r = await api.auth.login(mail, pass)
    if (r.twoFactor) {
      setChallenge(r.challenge)
      setStep('code')
    } else onIn(r.session)
  }
  const to = (s: Step) => {
    setError('')
    setPassword('')
    setStep(s)
  }

  return (
    <main className="a-login">
      <div className="a-login-brand">
        <img src="/brand/logo-mark-160.png" alt="" width="72" height="72" />
        <p>
          <strong>الجهاز التنفيذي</strong>
          لحفر وصيانة آبار المياه
        </p>
      </div>
      <div className="a-login-form">
        <h1>{TITLE[step]}</h1>
        {step === 'in' ? (
          <form onSubmit={run(() => signIn(email, password))}>
            <TextField label="البريد الإلكتروني" type="email" dir="ltr" autoComplete="username" required value={email} onChange={setEmail} />
            <TextField label="كلمة المرور" type="password" dir="ltr" autoComplete="current-password" required value={password} onChange={setPassword} />
            <Btn tone="main" type="submit" busy={busy}>
              {busy ? 'جارٍ الدخول…' : 'دخول'}
            </Btn>
            <Btn tone="quiet" onClick={() => to('forgot')}>
              نسيت كلمة المرور
            </Btn>
          </form>
        ) : null}
        {step === 'code' ? (
          <form onSubmit={run(async () => onIn(await api.auth.verify(challenge, code)))}>
            <TextField
              label="الرمز الذي وصل إلى بريدك"
              hint={IS_DEMO ? 'في الوضع التجريبي اكتب أي 6 أرقام.' : 'مكوّن من 6 أرقام. إن لم تجده فراجع البريد غير المرغوب.'}
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              maxLength={6}
              autoFocus
              required
              value={code}
              onChange={setCode}
            />
            <Btn tone="main" type="submit" busy={busy}>
              تحقق
            </Btn>
            <Btn tone="quiet" onClick={() => to('in')}>
              رجوع
            </Btn>
          </form>
        ) : null}
        {step === 'forgot' ? (
          <form
            onSubmit={run(async () => {
              await api.auth.forgot(email)
              setStep('sent')
            })}
          >
            <TextField label="البريد الإلكتروني" type="email" dir="ltr" autoComplete="username" required value={email} onChange={setEmail} />
            <Btn tone="main" type="submit" busy={busy}>
              أرسل رابط الاستعادة
            </Btn>
            <Btn tone="quiet" onClick={() => to('in')}>
              رجوع
            </Btn>
          </form>
        ) : null}
        {step === 'sent' ? (
          <>
            <p>
              {IS_DEMO
                ? 'في الوضع التجريبي لا يُرسل بريد. عند ربط الخادم يصل الرابط إلى صاحب الحساب.'
                : 'إن كان البريد مسجلًا فستصلك رسالة فيها رابط صالح لمدة 30 دقيقة.'}
            </p>
            <Btn onClick={() => to('in')}>العودة إلى الدخول</Btn>
          </>
        ) : null}
        {step === 'reset' ? (
          <form
            onSubmit={run(async () => {
              await api.auth.reset(token, password)
              setStep('changed')
            })}
          >
            <TextField label="كلمة المرور الجديدة" hint="12 حرفًا على الأقل" type="password" minLength={12} dir="ltr" autoComplete="new-password" required value={password} onChange={setPassword} />
            <Btn tone="main" type="submit" busy={busy}>
              احفظ كلمة المرور
            </Btn>
          </form>
        ) : null}
        {step === 'changed' ? <Btn onClick={() => to('in')}>سجّل الدخول</Btn> : null}
        {error ? (
          <p className="a-field-error" role="alert">
            {error}
          </p>
        ) : null}

        {IS_DEMO && step === 'in' ? (
          <section className="a-login-demo">
            <h2>وضع تجريبي</h2>
            <p>اختر دورًا لترى اللوحة كما يراها صاحبه.</p>
            <ul>
              {DEFAULT_ROLES.map((r) => (
                <li key={r.id}>
                  <button type="button" disabled={busy} onClick={() => run(() => signIn(`${r.id}@example.test`, 'demo'))()}>
                    {r.name}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  )
}
