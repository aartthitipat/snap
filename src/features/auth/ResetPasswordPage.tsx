import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Logo } from '../../components/Logo'
import { updatePassword } from './authActions'
import { useAuth } from './authContext'
import { translateAuthError } from './authErrors'
import { firstIssue, newPasswordSchema } from './authSchemas'
import styles from './ResetPasswordPage.module.css'
import { Credit } from '../../components/Credit'
import { Bone, SkeletonRegion } from '../../components/Skeleton'

export function ResetPasswordPage() {
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = newPasswordSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)))
    if (!parsed.success) return setError(firstIssue(parsed.error))
    setIsBusy(true)
    setError('')
    try {
      await updatePassword(parsed.data.password)
      navigate('/dashboard', { replace: true })
    } catch (caught) {
      setError(translateAuthError(caught))
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <main className={`container ${styles.page}`}>
      <Logo />
      <section className={`card ${styles.box}`} aria-labelledby="reset-title">
        <h1 id="reset-title">ตั้งรหัสผ่านใหม่</h1>
        {isLoading && (
          <SkeletonRegion label="กำลังตรวจสอบลิงก์…" className={styles.skeleton}>
            <Bone height="48px" radius="12px" />
            <Bone height="48px" radius="12px" />
            <Bone height="44px" radius="var(--radius-control)" />
          </SkeletonRegion>
        )}
        {!isLoading && !user && (
          <p role="alert" className={styles.error}>
            ลิงก์นี้หมดอายุหรือใช้ไปแล้ว <Link to="/login">ขอลิงก์ใหม่</Link>
          </p>
        )}
        {!isLoading && user && (
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <label className="field">
              รหัสผ่านใหม่
              <input
                className="input"
                type="password"
                name="password"
                autoComplete="new-password"
                maxLength={72}
                aria-describedby="new-password-hint"
                required
              />
              <span id="new-password-hint" className={styles.hint}>
                อย่างน้อย 8 ตัว มีทั้งตัวอักษรภาษาอังกฤษและตัวเลข
              </span>
            </label>
            <label className="field">
              ยืนยันรหัสผ่านใหม่
              <input
                className="input"
                type="password"
                name="confirm"
                autoComplete="new-password"
                maxLength={72}
                required
              />
            </label>
            <button type="submit" className="button" data-variant="primary" disabled={isBusy}>
              {isBusy ? 'กำลังบันทึก…' : 'บันทึกรหัสผ่านใหม่'}
            </button>
            {error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}
          </form>
        )}
      </section>
      <Credit />
    </main>
  )
}
