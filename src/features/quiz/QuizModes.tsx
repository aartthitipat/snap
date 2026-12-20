import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  buildChoiceQuestions,
  buildMatchingRound,
  buildTrueFalseQuestions,
  buildTypingQuestions,
  checkTypedAnswer,
  type QuizCard,
  type Random,
  type TypedVerdict,
} from './quizEngine'
import styles from './QuizPage.module.css'

export type ModeProps = {
  cards: QuizCard[]
  random: Random
  onComplete: (score: number, total: number) => void
}

function Progress({ index, total, score }: { index: number; total: number; score: number }) {
  return (
    <div className={styles.progressRow}>
      <span>
        ข้อ {Math.min(index + 1, total)} จาก {total}
      </span>
      <span className={styles.scoreChip}>ถูก {score}</span>
    </div>
  )
}

export function ChoiceQuiz({ cards, random, onComplete }: ModeProps) {
  const questions = useMemo(() => buildChoiceQuestions(cards, random), [cards, random])
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const question = questions[index]
  if (!question) return null

  function choose(option: string) {
    if (picked !== null || !question) return
    setPicked(option)
    if (option === question.answer) setScore((current) => current + 1)
  }

  function next() {
    if (index + 1 >= questions.length) return onComplete(score, questions.length)
    setIndex(index + 1)
    setPicked(null)
  }

  return (
    <div className={styles.quiz}>
      <Progress index={index} total={questions.length} score={score} />
      <h2 key={question.card.id} className={styles.prompt}>
        {question.card.front}
      </h2>
      <p className={styles.instruction}>เลือกความหมายที่ถูกต้อง</p>
      <div className={styles.options}>
        {question.options.map((option, optionIndex) => {
          const state =
            picked === null
              ? 'idle'
              : option === question.answer
                ? 'correct'
                : option === picked
                  ? 'wrong'
                  : 'idle'
          return (
            <button
              key={option}
              type="button"
              className={styles.option}
              data-state={state}
              aria-pressed={picked === option}
              disabled={picked !== null}
              onClick={() => choose(option)}
            >
              <span className={styles.optionKey}>{optionIndex + 1}</span>
              {option}
            </button>
          )
        })}
      </div>
      {picked !== null && (
        <Feedback
          isCorrect={picked === question.answer}
          answer={question.answer}
          onNext={next}
          isLast={index + 1 >= questions.length}
        />
      )}
    </div>
  )
}

export function TrueFalseQuiz({ cards, random, onComplete }: ModeProps) {
  const questions = useMemo(() => buildTrueFalseQuestions(cards, random), [cards, random])
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState<boolean | null>(null)
  const [score, setScore] = useState(0)
  const question = questions[index]
  if (!question) return null

  function choose(value: boolean) {
    if (answer !== null || !question) return
    setAnswer(value)
    if (value === question.isTrue) setScore((current) => current + 1)
  }

  function next() {
    if (index + 1 >= questions.length) return onComplete(score, questions.length)
    setIndex(index + 1)
    setAnswer(null)
  }

  return (
    <div className={styles.quiz}>
      <Progress index={index} total={questions.length} score={score} />
      <p className={styles.instruction}>ข้อความนี้ถูกหรือผิด?</p>
      <h2 className={styles.prompt}>
        {question.card.front} <span className={styles.equals}>=</span> {question.shownBack}
      </h2>
      <div className={styles.options}>
        {[true, false].map((value) => (
          <button
            key={String(value)}
            type="button"
            className={styles.option}
            data-state={
              answer === null
                ? 'idle'
                : value === question.isTrue
                  ? 'correct'
                  : value === answer
                    ? 'wrong'
                    : 'idle'
            }
            disabled={answer !== null}
            onClick={() => choose(value)}
          >
            {value ? 'จริง' : 'เท็จ'}
          </button>
        ))}
      </div>
      {answer !== null && (
        <Feedback
          isCorrect={answer === question.isTrue}
          answer={question.card.back}
          onNext={next}
          isLast={index + 1 >= questions.length}
        />
      )}
    </div>
  )
}

export function TypingQuiz({ cards, random, onComplete }: ModeProps) {
  const questions = useMemo(() => buildTypingQuestions(cards, random), [cards, random])
  const [index, setIndex] = useState(0)
  const [verdict, setVerdict] = useState<TypedVerdict | null>(null)
  const [score, setScore] = useState(0)
  const question = questions[index]
  if (!question) return null

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (verdict !== null || !question) return
    const typed = String(new FormData(event.currentTarget).get('answer') ?? '')
    const result = checkTypedAnswer(typed, question.back)
    setVerdict(result)
    if (result !== 'wrong') setScore((current) => current + 1)
  }

  function next() {
    if (index + 1 >= questions.length) return onComplete(score, questions.length)
    setIndex(index + 1)
    setVerdict(null)
  }

  return (
    <div className={styles.quiz}>
      <Progress index={index} total={questions.length} score={score} />
      <h2 key={question.id} className={styles.prompt}>
        {question.front}
      </h2>
      <form key={question.id} className={styles.typingForm} onSubmit={check}>
        <label className="field">
          พิมพ์คำตอบ
          <input className="input" name="answer" autoComplete="off" readOnly={verdict !== null} />
        </label>
        {verdict === null && (
          <button type="submit" className="button" data-variant="primary">
            ตรวจคำตอบ
          </button>
        )}
      </form>
      {verdict !== null && (
        <Feedback
          isCorrect={verdict !== 'wrong'}
          note={verdict === 'almost' ? 'เกือบถูก นับให้ แต่ระวังการสะกด' : undefined}
          answer={question.back}
          onNext={next}
          isLast={index + 1 >= questions.length}
        />
      )}
    </div>
  )
}

export function MatchingQuiz({ cards, random, onComplete }: ModeProps) {
  const round = useMemo(() => buildMatchingRound(cards, random), [cards, random])
  const [selectedFront, setSelectedFront] = useState<string | null>(null)
  const [matched, setMatched] = useState<Set<string>>(new Set())
  const [missed, setMissed] = useState<Set<string>>(new Set())
  const [flash, setFlash] = useState<string | null>(null)

  function pickBack(cardId: string) {
    if (!selectedFront) return
    if (cardId === selectedFront) {
      const nextMatched = new Set(matched).add(cardId)
      setMatched(nextMatched)
      setSelectedFront(null)
      if (nextMatched.size === round.pairs.length) {
        const firstTry = round.pairs.filter((card) => !missed.has(card.id)).length
        onComplete(firstTry, round.pairs.length)
      }
    } else {
      setMissed((current) => new Set(current).add(selectedFront))
      setFlash(cardId)
      window.setTimeout(() => setFlash(null), 500)
    }
  }

  return (
    <div className={styles.quiz}>
      <div className={styles.progressRow}>
        <span>
          จับคู่แล้ว {matched.size}/{round.pairs.length}
        </span>
        <span className={styles.scoreChip}>พลาด {missed.size}</span>
      </div>
      <p className={styles.instruction}>เลือกคำศัพท์ทางซ้าย แล้วเลือกความหมายที่ตรงกันทางขวา</p>
      <div className={styles.matching}>
        <div className={styles.column} role="group" aria-label="คำศัพท์">
          {round.fronts.map((card) => (
            <button
              key={card.id}
              type="button"
              className={styles.tile}
              data-state={matched.has(card.id) ? 'matched' : selectedFront === card.id ? 'selected' : 'idle'}
              aria-pressed={selectedFront === card.id}
              disabled={matched.has(card.id)}
              onClick={() => setSelectedFront(card.id)}
            >
              {card.front}
            </button>
          ))}
        </div>
        <div className={styles.column} role="group" aria-label="ความหมาย">
          {round.backs.map((card) => (
            <button
              key={card.id}
              type="button"
              className={styles.tile}
              data-state={matched.has(card.id) ? 'matched' : flash === card.id ? 'wrong' : 'idle'}
              disabled={matched.has(card.id) || !selectedFront}
              onClick={() => pickBack(card.id)}
            >
              {card.back}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function Feedback({
  isCorrect,
  answer,
  note,
  onNext,
  isLast,
}: {
  isCorrect: boolean
  answer: string
  note?: string
  onNext: () => void
  isLast: boolean
}) {
  const nextRef = useRef<HTMLButtonElement>(null)
  useEffect(() => nextRef.current?.focus(), [])
  return (
    <div role="status" className={styles.feedback} data-correct={isCorrect}>
      <div>
        <strong>{isCorrect ? 'ถูกต้อง!' : 'ยังไม่ถูก'}</strong> {note ?? (!isCorrect && `คำตอบคือ “${answer}”`)}
      </div>
      <button ref={nextRef} type="button" className="button" data-variant="primary" onClick={onNext}>
        {isLast ? 'ดูผลคะแนน' : 'ข้อต่อไป →'}
      </button>
    </div>
  )
}
