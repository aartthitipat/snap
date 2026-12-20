import { Rating } from 'ts-fsrs'
import { buildStudyQueue } from './buildQueue'
import {
  formatWait,
  previewWaits,
  scheduleNextReview,
  shouldRepeatInSession,
  type ReviewRow,
} from './scheduler'

const now = new Date('2026-12-20T14:00:00Z')

describe('scheduleNextReview', () => {
  it('schedules a new card answered easy days later', () => {
    const row = scheduleNextReview('card-1', undefined, Rating.Easy, now)
    expect(new Date(row.due).getTime() - now.getTime()).toBeGreaterThan(24 * 3600_000)
    expect(row.reps).toBe(1)
    expect(shouldRepeatInSession(row, now)).toBe(false)
  })

  it('keeps a forgotten card in the current session', () => {
    const row = scheduleNextReview('card-1', undefined, Rating.Again, now)
    expect(shouldRepeatInSession(row, now)).toBe(true)
  })

  it('pushes a well-known card further out after each good answer', () => {
    const first = scheduleNextReview('card-1', undefined, Rating.Easy, now)
    const later = new Date(first.due)
    const second = scheduleNextReview('card-1', first, Rating.Good, later)
    const firstGap = new Date(first.due).getTime() - now.getTime()
    const secondGap = new Date(second.due).getTime() - later.getTime()
    expect(secondGap).toBeGreaterThan(firstGap)
  })
})

describe('previewWaits', () => {
  it('shows a short wait for again and a longer one for easy', () => {
    const waits = previewWaits(undefined, now)
    expect(waits.again).toMatch(/นาที/)
    expect(waits.easy).toMatch(/วัน/)
  })
})

describe('formatWait', () => {
  it('uses Thai units', () => {
    expect(formatWait(30_000)).toBe('ไม่ถึง 1 นาที')
    expect(formatWait(10 * 60_000)).toBe('10 นาที')
    expect(formatWait(3 * 86_400_000)).toBe('3 วัน')
  })
})

describe('buildStudyQueue', () => {
  const cards = [
    { id: 'a', front: 'A', back: '1', position: 0 },
    { id: 'b', front: 'B', back: '2', position: 1 },
    { id: 'c', front: 'C', back: '3', position: 2 },
    { id: 'd', front: 'D', back: '4', position: 3 },
  ]
  const review = (cardId: string, due: string): ReviewRow => ({
    card_id: cardId,
    due,
    stability: 1,
    difficulty: 5,
    elapsed_days: 0,
    scheduled_days: 1,
    learning_steps: 0,
    reps: 1,
    lapses: 0,
    state: 2,
    last_review: null,
  })

  it('puts due cards first, skips future cards and limits new cards', () => {
    const reviews = new Map([
      ['b', review('b', '2026-12-19T00:00:00Z')],
      ['c', review('c', '2026-12-25T00:00:00Z')],
    ])
    const queue = buildStudyQueue(cards, reviews, now, { newLimit: 1 })
    expect(queue.map((card) => card.id)).toEqual(['b', 'a'])
  })
})

describe('study preferences', () => {
  const start = new Date('2026-12-20T00:00:00Z')

  it('schedules longer gaps when the target retention is lower', () => {
    const learned = scheduleNextReview('c', undefined, Rating.Easy, start)
    const later = new Date(learned.due)
    const relaxed = new Date(scheduleNextReview('c', learned, Rating.Good, later, 0.75).due).getTime()
    const strict = new Date(scheduleNextReview('c', learned, Rating.Good, later, 0.97).due).getTime()
    expect(relaxed).toBeGreaterThan(strict)
  })

  it('can take new cards in random order and respect the limit', () => {
    const cards = Array.from({ length: 10 }, (_, index) => ({
      id: `n${index}`,
      front: 'f',
      back: 'b',
      position: index,
    }))
    const values = [0.1, 0.9, 0.3, 0.7, 0.5, 0.2, 0.8, 0.4, 0.6]
    let call = 0
    const random = () => values[call++ % values.length] ?? 0
    const queue = buildStudyQueue(cards, new Map(), start, { newLimit: 4, newOrder: 'random', random })
    expect(queue).toHaveLength(4)
    expect(queue.map((card) => card.id)).not.toEqual(['n0', 'n1', 'n2', 'n3'])
    expect(buildStudyQueue(cards, new Map(), start, { newLimit: 0 })).toHaveLength(0)
  })
})
