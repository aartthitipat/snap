import { useMutation } from '@tanstack/react-query'
import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Celebrate } from '../../components/Celebrate'
import { DeckPicker } from '../decks/DeckPicker'
import { useDeck, useDeckRole } from '../decks/useDecks'
import { ShareSheet } from '../share/ShareSheet'
import { saveQuizResult, type QuizMode } from './quizApi'
import { seededRandom, type QuizCard } from './quizEngine'
import { ChoiceQuiz, MatchingQuiz, TrueFalseQuiz, TypingQuiz, type ModeProps } from './QuizModes'
import styles from './QuizPage.module.css'
import { StudyCardSkeleton } from '../../components/Skeleton'

const modes: { key: QuizMode; label: string; component: (props: ModeProps) => React.ReactNode }[] = [
  { key: 'choice', label: 'เลือกตอบ', component: ChoiceQuiz },
  { key: 'matching', label: 'จับคู่', component: MatchingQuiz },
  { key: 'truefalse', label: 'จริง / เท็จ', component: TrueFalseQuiz },
  { key: 'typing', label: 'พิมพ์ตอบ', component: TypingQuiz },
]

type Result = { score: number; total: number; saved: boolean }

function DeckQuiz({ deckId }: { deckId: string }) {
  const { data: deck, isLoading, isError } = useDeck(deckId)
  const { data: role } = useDeckRole(deckId)
  const [mode, setMode] = useState<QuizMode>('choice')
  const [round, setRound] = useState(1)
  const [seed, setSeed] = useState(() => Date.now())
  const [result, setResult] = useState<Result | null>(null)
  const startedAt = useRef(0)
  const save = useMutation({ mutationFn: saveQuizResult })

  const cards: QuizCard[] = useMemo(
    () => deck?.cards.map((card) => ({ id: card.id, front: card.front, back: card.back })) ?? [],
    [deck],
  )
  const random = useMemo(() => seededRandom(seed + round), [seed, round])

  if (isLoading) return <StudyCardSkeleton />
  if (isError || !deck) {
    return (
      <div className="card">
        <h2>เปิดชุดการ์ดนี้ไม่ได้</h2>
        <Link to="/quiz">เลือกชุดอื่น</Link>
      </div>
    )
  }

  function start(nextMode: QuizMode) {
    setMode(nextMode)
    setResult(null)
    setRound((current) => current + 1)
    setSeed(Date.now())
    startedAt.current = Date.now()
  }

  function complete(score: number, total: number) {
    setResult({ score, total, saved: false })
    save.mutate(
      {
        deckId,
        mode,
        score,
        total,
        durationSeconds: (Date.now() - (startedAt.current || Date.now())) / 1000,
      },
      { onSuccess: () => setResult((current) => (current ? { ...current, saved: true } : current)) },
    )
  }

  const Mode = modes.find((item) => item.key === mode)?.component ?? ChoiceQuiz
  const percent = result ? Math.round((result.score / result.total) * 100) : 0

  return (
    <>
      <div className={styles.head}>
        <div>
          <p className={styles.meta}>
            <Link to={`/decks/${deck.id}`}>{deck.title}</Link> · {deck.cards.length} ใบ
          </p>
          <h1 id="quiz-title">แบบทดสอบ</h1>
        </div>
        <div role="tablist" aria-label="รูปแบบแบบทดสอบ" className={styles.tabs}>
          {modes.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={mode === item.key}
              className={styles.tab}
              onClick={() => start(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {cards.length < 2 ? (
        <div className="card">
          <p>ต้องมีการ์ดอย่างน้อย 2 ใบถึงจะทำแบบทดสอบได้</p>
          <Link to={`/decks/${deck.id}`}>เพิ่มการ์ด</Link>
        </div>
      ) : result ? (
        <div className={`card ${styles.result}`} role="status">
          {percent >= 80 && <Celebrate />}
          <p className={styles.bigScore}>
            {result.score}/{result.total}
          </p>
          <p>
            {percent >= 80
              ? 'ยอดเยี่ยม! จำได้แม่นมาก'
              : percent >= 50
                ? 'ดีแล้ว ทบทวนอีกนิดจะดีขึ้นอีก'
                : 'ลองทบทวนการ์ดชุดนี้อีกรอบนะ'}
          </p>
          <p className={styles.meta}>
            {save.isError ? 'บันทึกคะแนนไม่สำเร็จ' : result.saved ? 'บันทึกคะแนนแล้ว' : 'กำลังบันทึกคะแนน…'}
          </p>
          <div className={styles.resultActions}>
            <button type="button" className="button" data-variant="primary" onClick={() => start(mode)}>
              ทำอีกรอบ
            </button>
            <Link className="button" to={`/study/${deck.id}`}>
              ไปทบทวน
            </Link>
            {role === 'owner' && <ShareSheet deckId={deck.id} deckTitle={deck.title} label="ท้าเพื่อนทำบ้าง" />}
          </div>
        </div>
      ) : (
        <div className="card">
          <Mode key={`${mode}-${round}`} cards={cards} random={random} onComplete={complete} />
        </div>
      )}
    </>
  )
}

export function QuizPage() {
  const { deckId } = useParams()
  return (
    <section className={`container ${styles.page}`} aria-labelledby="quiz-title">
      {deckId ? (
        <DeckQuiz deckId={deckId} />
      ) : (
        <>
          <div className={styles.head}>
            <h1 id="quiz-title">แบบทดสอบ</h1>
          </div>
          <DeckPicker hrefFor={(id) => `/quiz/${id}`} actionLabel="เริ่มทำแบบทดสอบ" />
        </>
      )}
    </section>
  )
}
