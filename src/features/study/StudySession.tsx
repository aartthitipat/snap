import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Grade } from 'ts-fsrs'
import { Celebrate } from '../../components/Celebrate'
import { Icon } from '../../components/Icon'
import { DEFAULT_DECK_PREFERENCES, type DeckPreferences } from '../decks/deckPreferences'
import { buildStudyQueue, type QueueCard } from './buildQueue'
import { cardSides } from './direction'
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
  preferences?: DeckPreferences
  doneExtra?: ReactNode
}

export function StudySession({
  title,
  cards,
  initialReviews,
  onRate,
  onFinish,
  now = () => new Date(),
  preferences = DEFAULT_DECK_PREFERENCES,
  doneExtra,
}: StudySessionProps) {
  const [reviews, setReviews] = useState(() => new Map(initialReviews))
  const [queue, setQueue] = useState(() =>
    buildStudyQueue(cards, initialReviews, now(), {
      newLimit: preferences.newPerSession,
      newOrder: preferences.newOrder,
    }),
  )
  const [isFlipped, setIsFlipped] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [doneCount, setDoneCount] = useState(0)
  const [totalAtStart] = useState(queue.length)
  const finishedReported = useRef(false)

  const card = queue[0]
  const currentReview = card ? reviews.get(card.id) : undefined
  const { retention, direction, autoSpeak } = preferences
  const sides = useMemo(() => (card ? cardSides(card, direction) : null), [card, direction])
  const waits = useMemo(
    () => (card ? previewWaits(currentReview, now(), retention) : null),
    [card, currentReview, now, retention],
  )

  useEffect(() => {
    if (!autoSpeak || !sides) return
    speak(isFlipped ? sides.answer : sides.question)
  }, [autoSpeak, sides, isFlipped])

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
      const next = scheduleNextReview(card.id, reviews.get(card.id), grade, moment, retention)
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
    [card, isSaving, now, onRate, reviews, retention],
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
      if ((event.key === 's' || event.key === 'S') && sides) speak(isFlipped ? sides.answer : sides.question)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [card, sides, isFlipped, rate])

  if (!card) {
    return (
      <div className={`card ${styles.done}`} role="status">
        {totalAtStart > 0 && <Celebrate />}
        <h2>{totalAtStart === 0 ? 'ยังไม่มีการ์ดที่ต้องทบทวนตอนนี้' : 'ทบทวนครบแล้ว เก่งมาก!'}</h2>
        <p>
          {totalAtStart === 0
            ? 'การ์ดทุกใบในชุดนี้ยังไม่ถึงรอบทบทวน กลับมาใหม่ภายหลังได้เลย'
            : `วันนี้ทบทวนชุดนี้ไป ${doneCount} ครั้ง ระบบนัดรอบถัดไปให้แล้ว`}
        </p>
        {doneExtra}
      </div>
    )
  }

  const remaining = queue.length
  if (!sides) return null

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
        aria-label={isFlipped ? `คำตอบ: ${sides.answer}` : `คำถาม: ${sides.question} คลิกเพื่อดูคำตอบ`}
        onClick={() => setIsFlipped((current) => !current)}
      >
        <span key={`${card.id}-${isFlipped}`} className={styles.face}>
          <span className={styles.side}>{isFlipped ? 'คำตอบ' : 'คำถาม'}</span>
          {isFlipped ? (
            <>
              <span className={styles.smallTerm}>{sides.question}</span>
              <span className={styles.answer}>{sides.answer}</span>
            </>
          ) : (
            <>
              <span className={styles.term}>{sides.question}</span>
              <span className={styles.hint}>คลิกการ์ด หรือกด Space เพื่อดูคำตอบ</span>
            </>
          )}
        </span>
      </button>

      <div className={styles.tools}>
        {canSpeak() && (
          <button
            type="button"
            className="button"
            onClick={() => speak(isFlipped ? sides.answer : sides.question)}
          >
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
