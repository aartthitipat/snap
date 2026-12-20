import type { TurnstileInstance } from '@marsidev/react-turnstile'
import { useRef, useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Icon } from '../../components/Icon'
import { Logo } from '../../components/Logo'
import { readAndClearAuthRedirectError } from '../../lib/authRedirect'
import { isSupabaseConfigured } from '../../lib/supabase'
import {
  sendMagicLink,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from './authActions'
import { useAuth } from './authContext'
import { translateAuthError } from './authErrors'
import { emailOnlySchema, firstIssue, loginSchema, signupSchema } from './authSchemas'
import { CaptchaField } from './CaptchaField'
import { GoogleMark } from './GoogleMark'
import styles from './LoginPage.module.css'
import { safeNextPath } from '../../lib/safePath'
import { Credit } from '../../components/Credit'

type Mode = 'login' | 'signup' | 'forgot'

type Feedback = { kind: 'error' | 'success'; text: string } | null

const copyByMode = {
  login: {
    title: 'ยินดีต้อนรับกลับมา',
    subtitle: 'เข้าสู่ระบบเพื่อทบทวนการ์ดและดูชุดที่เพื่อนแชร์มา',
    submit: 'เข้าสู่ระบบ',
  },
  signup: {
    title: 'สร้างบัญชีใหม่',
    subtitle: 'ใช้เวลาไม่ถึงนาที แล้วเริ่มสแกนโน้ตได้เลย',
    submit: 'สมัครและเริ่มใช้งาน',
  },
  forgot: {
    title: 'ลืมรหัสผ่าน',
    subtitle: 'ใส่อีเมลที่สมัครไว้ แล้วเราจะส่งลิงก์ตั้งรหัสผ่านใหม่ให้',
    submit: 'ส่งลิงก์ตั้งรหัสผ่านใหม่',
  },
} as const

export function LoginPage() {
  const { user, isLoading } = useAuth()
  const location = useLocation()
  const nextPath = safeNextPath((location.state as { from?: unknown } | null)?.from)

  const [mode, setMode] = useState<Mode>('login')
  const [showPassword, setShowPassword] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(() => {
    const redirectError = readAndClearAuthRedirectError()
    if (redirectError) return { kind: 'error', text: translateAuthError({ code: redirectError }) }
    if ((location.state as { closed?: unknown } | null)?.closed === true) {
      return { kind: 'success', text: 'ลบบัญชีเรียบร้อยแล้ว ขอบคุณที่ใช้ SnapCard' }
    }
    return null
  })
  const [captchaToken, setCaptchaToken] = useState<string | undefined>()
  const captchaRef = useRef<TurnstileInstance | undefined>(undefined)
  const copy = copyByMode[mode]

  if (!isLoading && user) return <Navigate to={nextPath} replace />

  function switchMode(next: Mode) {
    setMode(next)
    setFeedback(null)
  }

  async function run(task: () => Promise<void>, successText?: string) {
    setIsBusy(true)
    setFeedback(null)
    try {
      await task()
      if (successText) setFeedback({ kind: 'success', text: successText })
    } catch (error) {
      setFeedback({ kind: 'error', text: translateAuthError(error) })
    } finally {
      setIsBusy(false)
      captchaRef.current?.reset()
      setCaptchaToken(undefined)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))

    if (mode === 'login') {
      const parsed = loginSchema.safeParse(values)
      if (!parsed.success) return setFeedback({ kind: 'error', text: firstIssue(parsed.error) })
      void run(() => signInWithEmail(parsed.data.email, parsed.data.password, captchaToken))
      return
    }

    if (mode === 'signup') {
      const parsed = signupSchema.safeParse(values)
      if (!parsed.success) return setFeedback({ kind: 'error', text: firstIssue(parsed.error) })
      void run(
        () => signUpWithEmail(parsed.data.displayName, parsed.data.email, parsed.data.password, captchaToken),
        'สมัครเรียบร้อย เปิดอีเมลแล้วกดลิงก์ยืนยันก่อนเข้าสู่ระบบ',
      )
      return
    }

    const parsed = emailOnlySchema.safeParse(values)
    if (!parsed.success) return setFeedback({ kind: 'error', text: firstIssue(parsed.error) })
    void run(
      () => sendPasswordReset(parsed.data.email, captchaToken),
      'ถ้าอีเมลนี้มีบัญชีอยู่ เราส่งลิงก์ตั้งรหัสผ่านใหม่ไปแล้ว',
    )
  }

  function handleMagicLink(form: HTMLFormElement | null) {
    if (!form) return
    const parsed = emailOnlySchema.safeParse(Object.fromEntries(new FormData(form)))
    if (!parsed.success) return setFeedback({ kind: 'error', text: 'ใส่อีเมลก่อน แล้วค่อยกดส่งลิงก์' })
    void run(() => sendMagicLink(parsed.data.email, captchaToken), 'ถ้าอีเมลนี้มีบัญชีอยู่ เราส่งลิงก์เข้าสู่ระบบไปแล้ว')
  }

  return (
    <main className={styles.page}>
      <section className={styles.hero} aria-label="แนะนำ SnapCard">
        <Logo inverted />
        <div className={styles.heroText}>
          <p className={styles.kicker}>แฟลชการ์ดจากรูป สำหรับคนขี้เกียจจด</p>
          <p className={styles.headline}>
            ถ่ายรูปโน้ต
            <br />
            แล้วได้แฟลชการ์ด<span className={styles.highlight}>ทันที</span>
          </p>
          <p className={styles.heroLead}>อ่านข้อความไทย–อังกฤษ แบ่งหน้า–หลังให้อัตโนมัติ แล้วแชร์ให้เพื่อนทั้งห้องทบทวนด้วยกัน</p>
        </div>
        <div className={styles.stack} aria-hidden="true">
          <div className={styles.stackBack} />
          <div className={styles.stackFront}>
            <span className={styles.stackChip}>คำถาม</span>
            <span className={styles.stackTerm}>ไมโทคอนเดรีย</span>
          </div>
          <div className={styles.stackScan}>
            <span />
            <span />
            <span />
          </div>
        </div>
        <ul className={styles.features}>
          <li>
            <Icon name="camera" />
            สแกนรูปเป็นการ์ด
          </li>
          <li>
            <Icon name="link" />
            ส่งลิงก์ให้เพื่อนเปิดชุดการ์ด
          </li>
          <li>
            <Icon name="refresh" />
            ทบทวนตามรอบที่เหมาะกับคุณ
          </li>
        </ul>
      </section>

      <section className={styles.formSide} aria-labelledby="login-title">
        <div className={styles.formBox}>
          <div>
            <h1 id="login-title">{copy.title}</h1>
            <p className={styles.subtitle}>{copy.subtitle}</p>
          </div>

          {!isSupabaseConfigured && (
            <p role="status" className={styles.notice}>
              ยังไม่ได้ตั้งค่า Supabase ใส่ค่าใน .env.local ตาม README ก่อน
            </p>
          )}

          {mode !== 'forgot' && (
            <>
              <div role="tablist" aria-label="เลือกการเข้าใช้งาน" className={styles.tabs}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  className={styles.tab}
                  onClick={() => switchMode('login')}
                >
                  เข้าสู่ระบบ
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  className={styles.tab}
                  onClick={() => switchMode('signup')}
                >
                  สมัครสมาชิก
                </button>
              </div>

              <button
                type="button"
                className={`button ${styles.google}`}
                disabled={!isSupabaseConfigured || isBusy}
                onClick={() => void run(() => signInWithGoogle(nextPath))}
              >
                <GoogleMark />
                ดำเนินการต่อด้วย Google
              </button>

              <div className={styles.divider}>
                <span>หรือใช้อีเมล</span>
              </div>
            </>
          )}

          <form key={mode} className={styles.form} onSubmit={handleSubmit} noValidate>
            {mode === 'signup' && (
              <label className="field">
                ชื่อที่เพื่อนจะเห็น
                <input className="input" type="text" name="displayName" maxLength={40} required />
              </label>
            )}
            <label className="field">
              อีเมล
              <input className="input" type="email" name="email" autoComplete="email" required />
            </label>
            {mode !== 'forgot' && (
              <label className="field">
                รหัสผ่าน
                <span className={styles.passwordWrap}>
                  <input
                    className={`input ${styles.passwordInput}`}
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    aria-describedby={mode === 'signup' ? 'password-hint' : undefined}
                    maxLength={72}
                    required
                  />
                  <button
                    type="button"
                    className={styles.reveal}
                    aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((current) => !current)}
                  >
                    <Icon name="eye" />
                  </button>
                </span>
                {mode === 'signup' && (
                  <span id="password-hint" className={styles.hint}>
                    อย่างน้อย 8 ตัว มีทั้งตัวอักษรภาษาอังกฤษและตัวเลข
                  </span>
                )}
              </label>
            )}

            {mode === 'login' && (
              <div className={styles.row}>
                <button type="button" className={styles.linkButton} onClick={() => switchMode('forgot')}>
                  ลืมรหัสผ่าน?
                </button>
              </div>
            )}

            <CaptchaField captchaRef={captchaRef} onToken={setCaptchaToken} />

            <button
              type="submit"
              className="button"
              data-variant="primary"
              disabled={!isSupabaseConfigured || isBusy}
            >
              {isBusy ? 'กำลังดำเนินการ…' : copy.submit}
              {!isBusy && <Icon name="arrowRight" />}
            </button>

            {mode === 'login' && (
              <button
                type="button"
                className={styles.linkButton}
                disabled={!isSupabaseConfigured || isBusy}
                onClick={(event) => handleMagicLink(event.currentTarget.form)}
              >
                ส่งลิงก์เข้าสู่ระบบทางอีเมล (ไม่ต้องใช้รหัสผ่าน)
              </button>
            )}

            {mode === 'forgot' && (
              <button type="button" className={styles.linkButton} onClick={() => switchMode('login')}>
                กลับไปหน้าเข้าสู่ระบบ
              </button>
            )}

            {feedback && (
              <p
                role={feedback.kind === 'error' ? 'alert' : 'status'}
                className={feedback.kind === 'error' ? styles.error : styles.success}
              >
                {feedback.text}
              </p>
            )}
          </form>
          <Credit tone="compact" />
        </div>
      </section>
    </main>
  )
}
