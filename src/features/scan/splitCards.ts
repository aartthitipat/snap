import { detectCards } from './detectSides'
import { cleanLine, SEPARATOR } from './textTools'

export type SplitMode = 'auto' | 'separator' | 'pairs'

export type DraftCard = {
  front: string
  back: string
  unsure?: boolean
}

export type SplitSummary = {
  layout: string
  front: string
  flipped: number
  isGuess: boolean
}

export type SplitResult = {
  cards: DraftCard[]
  skipped: string[]
  summary: SplitSummary | null
}

export const MAX_CARD_TEXT = 1000
export const MAX_CARDS_PER_SCAN = 500

function clip(text: string) {
  return text.length > MAX_CARD_TEXT ? text.slice(0, MAX_CARD_TEXT) : text
}

export function splitLinesIntoCards(text: string, mode: SplitMode): SplitResult {
  if (mode === 'auto') {
    const detected = detectCards(text)
    if (!detected) return { cards: [], skipped: [], summary: null }
    return {
      ...detected,
      cards: detected.cards
        .slice(0, MAX_CARDS_PER_SCAN)
        .map((card) => ({ ...card, front: clip(card.front), back: clip(card.back) })),
    }
  }
  const lines = text.split(/\r?\n/).map(cleanLine).filter(Boolean)
  const cards: DraftCard[] = []
  const skipped: string[] = []

  if (mode === 'pairs') {
    for (let index = 0; index < lines.length; index += 2) {
      const front = lines[index]
      const back = lines[index + 1]
      if (front && back) cards.push({ front: clip(front), back: clip(back) })
      else if (front) skipped.push(front)
    }
  } else {
    for (const line of lines) {
      const match = SEPARATOR.exec(line)
      if (!match || match.index === 0) {
        skipped.push(line)
        continue
      }
      const front = line.slice(0, match.index).trim()
      const back = line.slice(match.index + match[0].length).trim()
      if (front && back) cards.push({ front: clip(front), back: clip(back) })
      else skipped.push(line)
    }
  }

  return { cards: cards.slice(0, MAX_CARDS_PER_SCAN), skipped, summary: null }
}
