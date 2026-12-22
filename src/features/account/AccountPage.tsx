import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { signOut } from '../auth/authActions'
import { useAuth } from '../auth/authContext'
import { useProfile } from '../auth/useProfile'
import { openIntro, openTutorial } from '../onboarding/onboardingStore'
import styles from './AccountPage.module.css'
import {
  CLOSE_ACCOUNT_PHRASE,
  closeMyAccount,
  downloadJson,
  exportFileName,
  exportMyData,
} from './accountApi'

type Notice = { kind: 'ok' | 'error' | 'warn'; text: string } | null

export function AccountPage() {
  const { user } = useAuth()
  const { data: profile } = useProfile()
  const navigate = useNavigate()
  const [isExporting, setIsExporting] = useState(false)
  const [exportNotice, setExportNotice] = useState<Notice>(null)
  const [closeNotice, setCloseNotice] = useState<Notice>(null)
  const [needsReauth, setNeedsReauth] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const [phrase, setPhrase] = useState('')

  async function handleExport() {
    setIsExporting(true)
    setExportNotice(null)
    try {
      downloadJson(await exportMyData(), exportFileName())
      setExportNotice({ kind: 'ok', text: 'ดาวน์โหลดไฟล์ข้อมูลแล้ว เก็บไฟล์ไว้ในที่ปลอดภัยนะ' })
    } catch {
      setExportNotice({ kind: 'error', text: 'ดาวน์โหลดไม่สำเร็จ ลองใหม่อีกครั้ง' })
    } finally {
      setIsExporting(false)
    }
  }

  async function handleClose(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (phrase.trim() !== CLOSE_ACCOUNT_PHRASE) {
      return setCloseNotice({ kind: 'error', text: `พิมพ์คำว่า “${CLOSE_ACCOUNT_PHRASE}” ให้ตรงก่อน` })
    }
    setIsClosing(true)
    setCloseNotice(null)
    try {
      const result = await closeMyAccount(phrase.trim())
      if (result === 'reauth_required') {
        setNeedsReauth(true)
        setCloseNotice({
          kind: 'warn',
          text: 'เพื่อความปลอดภัย ต้องเข้าสู่ระบบใหม่ก่อนลบบัญชี (ภายใน 15 นาทีหลังเข้าสู่ระบบ)',
        })
      } else if (result === 'closed') {
        await signOut().catch(() => undefined)
        navigate('/login', { replace: true, state: { closed: true } })
      } else {
        setCloseNotice({ kind: 'error', text: `พิมพ์คำว่า “${CLOSE_ACCOUNT_PHRASE}” ให้ตรงก่อน` })
      }
    } catch {
      setCloseNotice({ kind: 'error', text: 'ลบบัญชีไม่สำเร็จ ลองใหม่อีกครั้ง' })
    } finally {
      setIsClosing(false)
    }
  }

  async function reauthenticate() {
    await signOut().catch(() => undefined)
    navigate('/login', { replace: true, state: { from: '/account' } })
  }

  return (
    <section className={`container ${styles.page}`} aria-labelledby="account-title">
      <h1 id="account-title">บัญชีและข้อมูลส่วนตัว</h1>

      <section className="card" aria-labelledby="profile-title">
        <h2 id="profile-title">ข้อมูลบัญชี</h2>
        <dl className={styles.facts}>
          <div>
            <dt>ชื่อที่เพื่อนเห็น</dt>
            <dd>{profile?.display_name ?? '…'}</dd>
          </div>
          <div>
            <dt>อีเมล</dt>
            <dd>{user?.email ?? '—'}</dd>
          </div>
          <div>
            <dt>รหัสเพื่อน</dt>
            <dd>{profile?.friend_code ?? '…'}</dd>
          </div>
        </dl>
        <p className={styles.muted}>เปลี่ยนชื่อได้ที่หน้าเพื่อน · เพื่อนเห็นแค่ชื่อของคุณ ไม่เห็นอีเมล</p>
      </section>

      <section className="card" aria-labelledby="help-title">
        <h2 id="help-title">วิธีใช้</h2>
        <p className={styles.muted}>เปิดดูใหม่ได้ทุกเมื่อ</p>
        <div className={styles.row}>
          <button type="button" className="button" onClick={openTutorial}>
            ดูวิธีใช้อีกครั้ง
          </button>
          <button type="button" className="button" onClick={openIntro}>
            เล่นหน้าเปิดเว็บ
          </button>
        </div>
      </section>

      <section className="card" aria-labelledby="export-title">
        <h2 id="export-title">ดาวน์โหลดข้อมูลของฉัน</h2>
        <p className={styles.muted}>
          ไฟล์ JSON ที่มีชุดการ์ด การ์ดทุกใบ ประวัติการทบทวน คะแนนแบบทดสอบ รายชื่อเพื่อน และลิงก์ที่คุณสร้าง
        </p>
        <button type="button" className="button" disabled={isExporting} onClick={() => void handleExport()}>
          {isExporting ? 'กำลังเตรียมไฟล์…' : 'ดาวน์โหลดข้อมูล (.json)'}
        </button>
        {exportNotice && (
          <p role={exportNotice.kind === 'error' ? 'alert' : 'status'} className={styles[exportNotice.kind]}>
            {exportNotice.text}
          </p>
        )}
      </section>

      <section className={`card ${styles.danger}`} aria-labelledby="close-title">
        <h2 id="close-title">ลบบัญชี</h2>
        <ul className={styles.consequences}>
          <li>ชุดการ์ดที่คุณเป็นเจ้าของจะถูกลบ เพื่อนที่ได้รับแชร์จะเปิดไม่ได้อีก</li>
          <li>ประวัติการทบทวน คะแนน รายชื่อเพื่อน และลิงก์ทั้งหมดจะถูกลบ</li>
          <li>ลบแล้วกู้คืนไม่ได้ ถ้าอยากเก็บไว้ ดาวน์โหลดข้อมูลก่อน</li>
        </ul>
        <form className={styles.closeForm} onSubmit={(event) => void handleClose(event)} noValidate>
          <label className="field">
            พิมพ์ “{CLOSE_ACCOUNT_PHRASE}” เพื่อยืนยัน
            <input
              className="input"
              value={phrase}
              onChange={(event) => setPhrase(event.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <button
            type="submit"
            className={`button ${styles.dangerButton}`}
            disabled={isClosing || phrase.trim() !== CLOSE_ACCOUNT_PHRASE}
          >
            {isClosing ? 'กำลังลบ…' : 'ลบบัญชีถาวร'}
          </button>
        </form>
        {closeNotice && (
          <p role={closeNotice.kind === 'error' ? 'alert' : 'status'} className={styles[closeNotice.kind]}>
            {closeNotice.text}
          </p>
        )}
        {needsReauth && (
          <button
            type="button"
            className="button"
            data-variant="primary"
            onClick={() => void reauthenticate()}
          >
            เข้าสู่ระบบอีกครั้ง
          </button>
        )}
      </section>
    </section>
  )
}
