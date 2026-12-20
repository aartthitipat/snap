import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Grade } from 'ts-fsrs'
import { Icon } from '../../components/Icon'
import { buildStudyQueue, type QueueCard } from './buildQueue'
import { grades, previewWaits, scheduleNextReview, shouldRepeatInSession, type ReviewRow } from './scheduler'
import styles from './StudyPage.module.css'
import { speak, canSpeak } from './speech'

type StudySessionProps = {
  title: string
  cards: QueueCard[]
  initialReviews: Map<string, ReviewRow>
  onRate: (row: ReviewRow, rating: Grade, isExisting: boolean) => Promise<void>
  onFinish?: () => void
  now?: () => Date
}

export function StudySession({
  title,
  cards,
  initialReviews,
  onRate,
  onFinish,
  now = () => new Date(),
}: StudySessionProps) {
  const [reviews, setReviews] = useState(() => new Map(initialReviews))
  const [queue, setQueue] = useState(() => buildStudyQueue(cards, initialReviews, now()))
  const [isFlipped, setIsFlipped] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [doneCount, setDoneCount] = useState(0)
  const [totalAtStart] = useState(queue.length)
  const finishedReported = useRef(false)

  const card = queue[0]
  const currentReview = card ? reviews.get(card.id) : undefined
  const waits = useMemo(() => (card ? previewWaits(currentReview, now()) : null), [card, currentReview, now])

  useEffect(() => {
    if (!card && totalAtStart > 0 && !finishedReported.current) {
      finishedReported.current = true
      onFinish?.()
    }
  }, [card, onFinish, totalAtStart])

  const rate = useCallback(
    async (grade: Grade) => {
      if (!card || isSaving) return
      setIsSaving(true)
      setError('')
      const moment = now()
      const next = scheduleNextReview(card.id, reviews.get(card.id), grade, moment)
      try {
        await onRate(next, grade, reviews.has(card.id))
        setReviews((current) => new Map(current).set(card.id, next))
        setQueue((current) => {
          const rest = current.slice(1)
          return shouldRepeatInSession(next, moment) ? [...rest, card] : rest
        })
        setDoneCount((count) => count + 1)
        setIsFlipped(false)
      } catch {
        setError('บันทึกผลไม่สำเร็จ ลองกดอีกครั้ง')
      } finally {
        setIsSaving(false)
      }
    },
    [card, isSaving, now, onRate, reviews],
  )

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (event.key === ' ' && card) {
        event.preventDefault()
        setIsFlipped((current) => !current)
      }
      const grade = grades.find((item) => item.shortcut === event.key)
      if (grade && isFlipped) void rate(grade.rating)
      if ((event.key === 's' || event.key === 'S') && card) speak(isFlipped ? card.back : card.front)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [card, isFlipped, rate])

  if (!card) {
    return (
      <div className={`card ${styles.done}`} role="status">
        <h2>{totalAtStart === 0 ? 'ยังไม่มีการ์ดที่ต้องทบทวนตอนนี้' : 'ทบทวนครบแล้ว เก่งมาก!'}</h2>
        <p>
          {totalAtStart === 0
            ? 'การ์ดทุกใบในชุดนี้ยังไม่ถึงรอบทบทวน กลับมาใหม่ภายหลังได้เลย'
            : `วันนี้ทบทวนชุดนี้ไป ${doneCount} ครั้ง ระบบนัดรอบถัดไปให้แล้ว`}
        </p>
      </div>
    )
  }

  const remaining = queue.length

  return (
    <div className={styles.session}>
      <div className={styles.progressRow}>
        <progress
          className={styles.progress}
          aria-label="ความคืบหน้า"
          max={Math.max(totalAtStart, doneCount + remaining)}
          value={doneCount}
        />
        <span className={styles.counter}>เหลือ {remaining} ใบ</span>
      </div>

      <button
        type="button"
        className={styles.card}
        data-flipped={isFlipped}
        aria-label={isFlipped ? `คำตอบ: ${card.back}` : `คำถาม: ${card.front} คลิกเพื่อดูคำตอบ`}
        onClick={() => setIsFlipped((current) => !current)}
      >
        <span className={styles.side}>{isFlipped ? 'คำตอบ' : 'คำถาม'}</span>
        {isFlipped ? (
          <>
            <span className={styles.smallTerm}>{card.front}</span>
            <span className={styles.answer}>{card.back}</span>
          </>
        ) : (
          <>
            <span className={styles.term}>{card.front}</span>
            <span className={styles.hint}>คลิกการ์ด หรือกด Space เพื่อดูคำตอบ</span>
          </>
        )}
      </button>

      <div className={styles.tools}>
        {canSpeak() && (
          <button type="button" className="button" onClick={() => speak(isFlipped ? card.back : card.front)}>
            <Icon name="speaker" />
            อ่านออกเสียง
          </button>
        )}
        <span className={styles.deckName}>{title}</span>
      </div>

      <div>
        <p className={styles.rateHint}>
          {isFlipped ? 'จำได้แค่ไหน? ระบบจะเลือกวันทบทวนครั้งถัดไปให้' : 'ดูคำตอบก่อน แล้วค่อยให้คะแนนความจำ'}
        </p>
        <div className={styles.ratings}>
          {grades.map((grade) => (
            <button
              key={grade.key}
              type="button"
              className={styles.rate}
              data-rating={grade.key}
              disabled={!isFlipped || isSaving}
              onClick={() => void rate(grade.rating)}
            >
              {grade.label}
              <span className={styles.rateSub}>
                อีก {waits?.[grade.key]} · {grade.shortcut}
              </span>
            </button>
          ))}
        </div>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
