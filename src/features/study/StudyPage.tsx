import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { Link, useParams } from 'react-router'
import type { Grade } from 'ts-fsrs'
import { DeckPicker } from '../decks/DeckPicker'
import type { ReviewRow } from './scheduler'
import { saveReview } from './studyApi'
import styles from './StudyPage.module.css'
import { StudySession } from './StudySession'
import { StudyStatsPanel } from './StudyStatsPanel'
import { studyKeys, useStudySet } from './useStudy'

function DeckStudy({ deckId }: { deckId: string }) {
  const queryClient = useQueryClient()
  const { data, isLoading, isError } = useStudySet(deckId)

  const handleRate = useCallback(
    (row: ReviewRow, rating: Grade, isExisting: boolean) => saveReview(row, rating, isExisting),
    [],
  )
  const handleFinish = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: studyKeys.due })
    void queryClient.invalidateQueries({ queryKey: studyKeys.stats })
  }, [queryClient])

  if (isLoading) return <p role="status">กำลังโหลดการ์ด…</p>
  if (isError || !data) {
    return (
      <div className="card">
        <h2>เปิดชุดการ์ดนี้ไม่ได้</h2>
        <Link to="/study">เลือกชุดอื่น</Link>
      </div>
    )
  }

  return (
    <>
      <div className={styles.head}>
        <p className={styles.meta}>
          <Link to={`/decks/${data.deckId}`}>ดูการ์ดทั้งหมด</Link> · {data.cards.length} ใบ
        </p>
        <h1 id="study-title">{data.title}</h1>
      </div>
      <StudySession
        key={data.deckId}
        title={data.title}
        cards={data.cards}
        initialReviews={data.reviews}
        onRate={handleRate}
        onFinish={handleFinish}
      />
    </>
  )
}

export function StudyPage() {
  const { deckId } = useParams()

  return (
    <section className={`container ${styles.page}`} aria-labelledby="study-title">
      <div className={styles.main}>
        {deckId ? (
          <DeckStudy deckId={deckId} />
        ) : (
          <>
            <div className={styles.head}>
              <h1 id="study-title">ทบทวน</h1>
              <p className={styles.meta}>เลือกชุดที่ถึงรอบทบทวน ตัวเลขสีเหลืองคือจำนวนการ์ดที่ควรทบทวนตอนนี้</p>
            </div>
            <DeckPicker hrefFor={(id) => `/study/${id}`} actionLabel="เริ่มทบทวน" showDue />
          </>
        )}
      </div>
      <StudyStatsPanel />
    </section>
  )
}
