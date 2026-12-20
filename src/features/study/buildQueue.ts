import type { ReviewRow } from './scheduler'

export type QueueCard = {
  id: string
  front: string
  back: string
  position: number
}

export const NEW_CARDS_PER_SESSION = 20

export function buildStudyQueue(
  cards: QueueCard[],
  reviews: Map<string, ReviewRow>,
  now: Date,
  newLimit = NEW_CARDS_PER_SESSION,
) {
  const due = cards
    .filter((card) => {
      const review = reviews.get(card.id)
      return review !== undefined && new Date(review.due).getTime() <= now.getTime()
    })
    .sort(
      (a, b) =>
        new Date(reviews.get(a.id)?.due ?? 0).getTime() - new Date(reviews.get(b.id)?.due ?? 0).getTime(),
    )

  const fresh = cards
    .filter((card) => !reviews.has(card.id))
    .sort((a, b) => a.position - b.position)
    .slice(0, newLimit)

  return [...due, ...fresh]
}

export function nextDueTime(reviews: Map<string, ReviewRow>) {
  let earliest: number | null = null
  for (const review of reviews.values()) {
    const time = new Date(review.due).getTime()
    if (earliest === null || time < earliest) earliest = time
  }
  return earliest === null ? null : new Date(earliest)
}
