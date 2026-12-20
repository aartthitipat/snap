import { requireSupabase } from '../../lib/requireSupabase'
import type { QueueCard } from './buildQueue'
import type { ReviewRow } from './scheduler'

export type StudySet = {
  deckId: string
  title: string
  cards: QueueCard[]
  reviews: Map<string, ReviewRow>
}

const REVIEW_COLUMNS =
  'card_id, due, stability, difficulty, elapsed_days, scheduled_days, learning_steps, reps, lapses, state, last_review'

export async function fetchStudySet(deckId: string): Promise<StudySet> {
  const client = requireSupabase()
  const [deck, reviews] = await Promise.all([
    client
      .from('decks')
      .select('id, title, cards(id, front, back, position)')
      .eq('id', deckId)
      .single<{ id: string; title: string; cards: QueueCard[] }>(),
    client
      .from('reviews')
      .select(`${REVIEW_COLUMNS}, cards!inner(deck_id)`)
      .eq('cards.deck_id', deckId)
      .returns<(ReviewRow & { cards: unknown })[]>(),
  ])
  if (deck.error) throw deck.error
  if (reviews.error) throw reviews.error

  return {
    deckId: deck.data.id,
    title: deck.data.title,
    cards: deck.data.cards,
    reviews: new Map(reviews.data.map(({ cards: _ignored, ...row }) => [row.card_id, row as ReviewRow])),
  }
}

export async function saveReview(row: ReviewRow, rating: number, isExisting: boolean) {
  const client = requireSupabase()
  const { card_id: cardId, ...schedule } = row
  const { error } = isExisting
    ? await client.from('reviews').update(schedule).eq('card_id', cardId)
    : await client.from('reviews').insert(row)
  if (error) throw error
  const log = await client.from('review_logs').insert({ card_id: row.card_id, rating })
  if (log.error) throw log.error
}

export type DueCount = { deck_id: string; new_count: number; due_count: number }

export async function fetchDueCounts(): Promise<Map<string, DueCount>> {
  const { data, error } = await requireSupabase().rpc('deck_due_counts')
  if (error) throw error
  return new Map((data as DueCount[]).map((row) => [row.deck_id, row]))
}

export type StudyStats = { reviewed_today: number; streak_days: number; due_now: number }

export async function fetchStudyStats(): Promise<StudyStats> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Bangkok'
  const { data, error } = await requireSupabase().rpc('my_study_stats', { time_zone: timeZone })
  if (error) throw error
  return (data as StudyStats[])[0] ?? { reviewed_today: 0, streak_days: 0, due_now: 0 }
}
