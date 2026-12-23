import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../cms/api'
import { CODE_LENGTH, codeDigits } from '../../cms/format'
import { readRoute, toApiError } from '../../cms/hooks'
import { IS_DEMO } from '../../cms/http'
import { DEFAULT_ROLES } from '../../cms/permissions'
import type { Session } from '../../cms/types'
import { Btn, TextField } from '../ui'

type Step = 'in' | 'code' | 'setup' | 'forgot' | 'sent' | 'reset' | 'changed'
const TITLE: Record<Step, string> = {
  in: 'تسجيل الدخول',
  code: 'رمز التحقق',
  setup: 'اختر كلمة مرورك',
  forgot: 'استعادة كلمة المرور',
  sent: 'راجع بريدك',
  reset: 'كلمة مرور جديدة',
  changed: 'تغيّرت كلمة المرور',
}

const RESEND_SECONDS = 60

/** Counts down so nobody asks for a second email while the first is on its way. */
function Resend({ onResend, busy }: { onResend: () => void; busy: boolean }) {
  const [left, setLeft] = useState(RESEND_SECONDS)
  useEffect(() => {
    if (!left) return
    const t = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(t)
  }, [left])
  return (
    <Btn tone="quiet" disabled={busy || left > 0} onClick={onResend}>
      {left ? `إعادة الإرسال بعد ${left} ثانية` : 'أرسل رمزًا جديدًا'}
    </Btn>
  )
}

export function Login({ onIn, problem }: { onIn: (s: Session) => void; problem: string }) {
  const token = readRoute().query.get('reset') ?? ''
  const [step, setStep] = useState<Step>(token ? 'reset' : 'in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [challenge, setChallenge] = useState('')
  const [firstLogin, setFirstLogin] = useState(false)
  const [setup, setSetup] = useState('')
  const [sends, setSends] = useState(0)
  const [error, setError] = useState(problem)
  const [busy, setBusy] = useState(false)
  const title = step === 'code' && firstLogin ? 'تحقق من حسابك' : TITLE[step]
  useEffect(() => {
    document.title = `${title} | لوحة إدارة الموقع`
  }, [title])

  const run = (fn: () => Promise<void>) => async (e?: FormEvent) => {
    e?.preventDefault()
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (x) {
      const err = toApiError(x)
      // The code or the setup token ran out: only a new sign-in gives another.
      if (err.status === 401 && (step === 'code' || step === 'setup')) to('in')
      // These forms have one place for errors, and the field's own message is the precise one.
      setError(Object.values(err.fields)[0] ?? err.message)
    } finally {
      setBusy(false)
    }
  }
  const signIn = async (mail: string, pass: string) => {
    const r = await api.auth.login(mail, pass)
    if (r.twoFactor) {
      setEmail(mail)
      setChallenge(r.challenge)
      setFirstLogin(r.firstLogin)
      setSends(0)
      to('code')
    } else onIn(r.session)
  }
  const to = (s: Step) => {
    setError('')
    setPassword('')
    setCode('')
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
        <h1>{title}</h1>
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
          <form
            onSubmit={run(async () => {
              const r = await api.auth.verify(challenge, code)
              if ('setup' in r) {
                setSetup(r.setup)
                to('setup')
              } else onIn(r)
            })}
          >
            <p className="a-login-lead">
              {IS_DEMO ? 'في الموقع الحقيقي يصل رمز إلى ' : 'أرسلنا رمزًا إلى '}
              <bdi>{email}</bdi>.
            </p>
            {sends ? (
              <p className="a-login-lead" role="status" key={sends}>
                أرسلنا رمزًا جديدًا. الرمز السابق لم يعد يعمل.
              </p>
            ) : null}
            <TextField
              key={sends}
              className="a-code"
              label={`الرمز المكوّن من ${CODE_LENGTH} أرقام`}
              hint={IS_DEMO ? `في الوضع التجريبي اكتب أي ${CODE_LENGTH} أرقام.` : 'صالح لمدة 10 دقائق. إن لم تجده فراجع البريد غير المرغوب.'}
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              autoFocus
              required
              value={code}
              onChange={(v) => setCode(codeDigits(v))}
            />
            <Btn tone="main" type="submit" busy={busy}>
              تحقق
            </Btn>
            <Resend
              key={`r${sends}`}
              busy={busy}
              onResend={run(async () => {
                setChallenge((await api.auth.resend(challenge)).challenge)
                setCode('')
                setSends(sends + 1)
              })}
            />
            <Btn tone="quiet" onClick={() => to('in')}>
              رجوع
            </Btn>
          </form>
        ) : null}
        {step === 'setup' ? (
          <form onSubmit={run(async () => onIn(await api.auth.activate(setup, password)))}>
            <p className="a-login-lead">تحققنا من بريدك. اختر كلمة مرور خاصة بك بدل المؤقتة لتدخل اللوحة.</p>
            <input type="email" autoComplete="username" value={email} readOnly hidden />
            <TextField label="كلمة المرور الجديدة" hint="12 حرفًا على الأقل" type="password" minLength={12} dir="ltr" autoComplete="new-password" autoFocus required value={password} onChange={setPassword} />
            <Btn tone="main" type="submit" busy={busy}>
              احفظ وادخل اللوحة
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
