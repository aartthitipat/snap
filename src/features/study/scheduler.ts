import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  type Card as FsrsCard,
  type Grade,
} from 'ts-fsrs'

export type ReviewRow = {
  card_id: string
  due: string
  stability: number
  difficulty: number
  elapsed_days: number
  scheduled_days: number
  learning_steps: number
  reps: number
  lapses: number
  state: number
  last_review: string | null
}

export const grades = [
  { rating: Rating.Again, key: 'again', label: 'ลืม', shortcut: '1' },
  { rating: Rating.Hard, key: 'hard', label: 'ยาก', shortcut: '2' },
  { rating: Rating.Good, key: 'good', label: 'จำได้', shortcut: '3' },
  { rating: Rating.Easy, key: 'easy', label: 'ง่ายมาก', shortcut: '4' },
] as const satisfies readonly { rating: Grade; key: string; label: string; shortcut: string }[]

export const DEFAULT_RETENTION = 0.9

const schedulers = new Map<number, ReturnType<typeof fsrs>>()

function schedulerFor(retention: number) {
  const key = Math.round(Math.min(Math.max(retention, 0.7), 0.97) * 100) / 100
  let scheduler = schedulers.get(key)
  if (!scheduler) {
    scheduler = fsrs(generatorParameters({ enable_fuzz: true, request_retention: key }))
    schedulers.set(key, scheduler)
  }
  return scheduler
}

export function toFsrsCard(row: ReviewRow | undefined, now: Date): FsrsCard {
  if (!row) return createEmptyCard(now)
  return {
    due: new Date(row.due),
    stability: row.stability,
    difficulty: row.difficulty,
    elapsed_days: row.elapsed_days,
    scheduled_days: row.scheduled_days,
    learning_steps: row.learning_steps,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state,
    last_review: row.last_review ? new Date(row.last_review) : undefined,
  }
}

export function scheduleNextReview(
  cardId: string,
  row: ReviewRow | undefined,
  grade: Grade,
  now: Date,
  retention = DEFAULT_RETENTION,
): ReviewRow {
  const next = schedulerFor(retention).next(toFsrsCard(row, now), now, grade).card
  return {
    card_id: cardId,
    due: next.due.toISOString(),
    stability: next.stability,
    difficulty: next.difficulty,
    elapsed_days: next.elapsed_days,
    scheduled_days: next.scheduled_days,
    learning_steps: next.learning_steps,
    reps: next.reps,
    lapses: next.lapses,
    state: next.state,
    last_review: next.last_review ? next.last_review.toISOString() : now.toISOString(),
  }
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export function formatWait(milliseconds: number) {
  if (milliseconds < MINUTE) return 'ไม่ถึง 1 นาที'
  if (milliseconds < HOUR) return `${Math.round(milliseconds / MINUTE)} นาที`
  if (milliseconds < DAY) return `${Math.round(milliseconds / HOUR)} ชม.`
  if (milliseconds < 30 * DAY) return `${Math.round(milliseconds / DAY)} วัน`
  if (milliseconds < 365 * DAY) return `${Math.round(milliseconds / (30 * DAY))} เดือน`
  return `${(milliseconds / (365 * DAY)).toFixed(1)} ปี`
}

export function previewWaits(
  row: ReviewRow | undefined,
  now: Date,
  retention = DEFAULT_RETENTION,
): Record<(typeof grades)[number]['key'], string> {
  const preview = schedulerFor(retention).repeat(toFsrsCard(row, now), now)
  const wait = (grade: Grade) => formatWait(preview[grade].card.due.getTime() - now.getTime())
  return {
    again: wait(Rating.Again),
    hard: wait(Rating.Hard),
    good: wait(Rating.Good),
    easy: wait(Rating.Easy),
  }
}

export const RELEARN_WITHIN_SESSION_MS = 20 * MINUTE

export function shouldRepeatInSession(row: ReviewRow, now: Date) {
  return new Date(row.due).getTime() - now.getTime() <= RELEARN_WITHIN_SESSION_MS
}
