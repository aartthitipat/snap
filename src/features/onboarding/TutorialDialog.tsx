import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Icon } from '../../components/Icon'
import { useProfile, useProfileSettings } from '../auth/useProfile'
import { closeTutorial, openTutorial, useOnboarding } from './onboardingStore'
import styles from './TutorialDialog.module.css'

type Step = { title: string; text: string; picture: ReactNode }

const steps: Step[] = [
  {
    title: 'ถ่ายรูป แล้วได้ข้อความ',
    text: 'เลือกรูปชีท สไลด์ หรือโน้ต ระบบอ่านไทยและอังกฤษให้ในเครื่องของคุณ รูปไม่ถูกส่งไปไหน',
    picture: (
      <div className={styles.scan}>
        <div className={styles.paper}>
          <i />
          <i />
          <i />
          <i />
        </div>
        <Icon name="arrowRight" size={26} />
        <div className={styles.lines}>
          <span>ไมโทคอนเดรีย – สร้างพลังงาน</span>
          <span>ไรโบโซม – สร้างโปรตีน</span>
        </div>
      </div>
    ),
  },
  {
    title: 'แยกหน้า–หลังให้เอง',
    text: 'ระบบดูว่าอะไรคือคำถาม อะไรคือคำตอบ ใบไหนไม่แน่ใจจะขึ้นสีเหลือง กด “สลับ” แก้ได้ทันที',
    picture: (
      <div className={styles.sides}>
        <div data-side="front">
          <small>หน้า</small>
          <strong>apple</strong>
        </div>
        <Icon name="swap" size={26} />
        <div data-side="back">
          <small>หลัง</small>
          <strong>แอปเปิล</strong>
        </div>
      </div>
    ),
  },
  {
    title: 'ทบทวนเท่าที่จำเป็น',
    text: 'พลิกการ์ดแล้วบอกว่าจำได้แค่ไหน ใบที่ยากจะกลับมาเร็ว ใบที่จำได้แล้วจะเว้นนานขึ้น',
    picture: (
      <div className={styles.ratings}>
        <span data-tone="bad">ลืม</span>
        <span data-tone="sun">ยาก</span>
        <span data-tone="accent">จำได้</span>
        <span data-tone="good">ง่ายมาก</span>
      </div>
    ),
  },
  {
    title: 'แชร์ให้ใครก็ได้',
    text: 'กดแชร์แล้วส่งลิงก์หรือคิวอาร์โค้ด คนรับไม่ต้องเป็นเพื่อนกับคุณก่อน แค่เข้าสู่ระบบก็ใช้ได้เลย',
    picture: (
      <div className={styles.share}>
        <span>ก</span>
        <Icon name="link" size={26} />
        <span>ข</span>
        <span>ค</span>
        <span>ง</span>
      </div>
    ),
  },
  {
    title: 'ดูทุกอย่างที่แดชบอร์ด',
    text: 'วันนี้ต้องทบทวนกี่ใบ ทำต่อเนื่องมากี่วัน และการ์ดไหนที่ยังพลาดบ่อย รวมอยู่ในหน้าเดียว',
    picture: (
      <div className={styles.bars}>
        {[34, 58, 42, 76, 52, 92, 68].map((height, index) => (
          <i key={index} style={{ height: `${height}%` }} />
        ))}
      </div>
    ),
  },
]

function Tutorial({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [index, setIndex] = useState(0)
  const navigate = useNavigate()
  const isLast = index === steps.length - 1
  const step = steps[index]

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    dialog.focus()
  }, [])

  function handleKeys(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === 'ArrowRight') setIndex((current) => Math.min(current + 1, steps.length - 1))
    if (event.key === 'ArrowLeft') setIndex((current) => Math.max(current - 1, 0))
  }

  function start() {
    onClose()
    navigate('/scan')
  }

  if (!step) return null

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="tutorial-title"
      tabIndex={-1}
      onKeyDown={handleKeys}
      onClose={onClose}
    >
      <div className={styles.top}>
        <p className={styles.count}>
          วิธีใช้ {index + 1}/{steps.length}
        </p>
        <button type="button" className={styles.skip} onClick={onClose}>
          {isLast ? 'ปิด' : 'ข้าม'}
        </button>
      </div>
      <div key={index} className={styles.step}>
        <div className={styles.picture} aria-hidden="true">
          {step.picture}
        </div>
        <div aria-live="polite" className={styles.text}>
          <h2 id="tutorial-title">{step.title}</h2>
          <p>{step.text}</p>
        </div>
      </div>
      <div className={styles.dots} aria-hidden="true">
        {steps.map((item, position) => (
          <i key={item.title} data-active={position === index} />
        ))}
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          className="button"
          disabled={index === 0}
          onClick={() => setIndex((current) => current - 1)}
        >
          ย้อนกลับ
        </button>
        <button
          type="button"
          className="button"
          data-variant="primary"
          onClick={() => (isLast ? start() : setIndex((current) => current + 1))}
        >
          {isLast ? 'สร้างชุดแรกเลย' : 'ถัดไป'}
        </button>
      </div>
    </dialog>
  )
}

export function TutorialDialog() {
  const { isIntroOpen, isTutorialOpen } = useOnboarding()
  const { data: profile } = useProfile()
  const { mutate } = useProfileSettings()
  const isNew = profile?.tutorial_done === false
  const wasOffered = useRef(false)

  useEffect(() => {
    if (!isNew || isIntroOpen || wasOffered.current) return
    wasOffered.current = true
    openTutorial()
  }, [isNew, isIntroOpen])

  function close() {
    closeTutorial()
    if (isNew) mutate({ tutorial_done: true })
  }

  return isTutorialOpen && !isIntroOpen ? <Tutorial onClose={close} /> : null
}
