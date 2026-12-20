import type { DeckPreferences } from '../decks/deckPreferences'

export type Sides = { question: string; answer: string; reversed: boolean }

function stableCoin(id: string) {
  let hash = 0
  for (const character of id) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) >>> 0
  return hash % 2 === 1
}

export function cardSides(
  card: { id: string; front: string; back: string },
  direction: DeckPreferences['direction'],
): Sides {
  const reversed = direction === 'back' || (direction === 'mixed' && stableCoin(card.id))
  return reversed
    ? { question: card.back, answer: card.front, reversed }
    : { question: card.front, answer: card.back, reversed }
}
