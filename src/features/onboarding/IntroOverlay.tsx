import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { LogoMark } from '../../components/Logo'
import styles from './IntroOverlay.module.css'
import { closeIntro, useOnboarding } from './onboardingStore'

const LEAVE_MS = 260

function Intro() {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [isLeaving, setIsLeaving] = useState(false)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    dialog.focus()
  }, [])

  useEffect(() => {
    if (!isLeaving) return
    const timer = window.setTimeout(closeIntro, LEAVE_MS)
    return () => window.clearTimeout(timer)
  }, [isLeaving])

  const leave = () => setIsLeaving(true)

  return (
    <dialog
      ref={dialogRef}
      className={styles.intro}
      data-leaving={isLeaving}
      aria-labelledby="intro-title"
      tabIndex={-1}
      onCancel={(event) => {
        event.preventDefault()
        leave()
      }}
      onClose={closeIntro}
    >
      <div className={styles.stage}>
        <div className={styles.glow} aria-hidden="true" />
        <header className={styles.top}>
          <span className={styles.brand}>
            <span className={styles.mark}>
              <LogoMark outline="#141a33" />
            </span>
            <span className={styles.word}>SnapCard</span>
          </span>
          <button type="button" className={styles.skip} onClick={leave}>
            ข้าม
          </button>
        </header>
        <div className={styles.copy}>
          <p className={styles.pill}>แฟลชการ์ดจากรูป สำหรับคนขี้เกียจจด</p>
          <h1 id="intro-title" className={styles.title}>
            ถ่ายรูปโน้ต
            <br />
            แล้วได้แฟลชการ์ด<span>ทันที</span>
          </h1>
          <p className={styles.lead}>อ่านข้อความไทย–อังกฤษ แบ่งหน้า–หลังให้อัตโนมัติ แล้วแชร์ให้ใครก็ได้ทบทวนด้วยกัน</p>
          <button type="button" className={styles.start} onClick={leave}>
            เริ่มใช้งานฟรี →
          </button>
        </div>
        <div className={styles.deck} aria-hidden="true">
          <div className={styles.dealt} data-card="indigo" />
          <div className={styles.dealt} data-card="sun" />
          <div className={styles.dealt} data-card="front">
            <div className={styles.face}>
              <span>คำถาม</span>
              <strong>ไมโทคอนเดรีย</strong>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  )
}

export function IntroOverlay() {
  const { isIntroOpen } = useOnboarding()
  return isIntroOpen ? <Intro /> : null
}
