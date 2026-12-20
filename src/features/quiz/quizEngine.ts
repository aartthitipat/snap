export type QuizCard = { id: string; front: string; back: string }

export type Random = () => number

export function seededRandom(seed: number): Random {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapWith = Math.floor(random() * (index + 1))
    const current = copy[index] as T
    copy[index] = copy[swapWith] as T
    copy[swapWith] = current
  }
  return copy
}

export const QUESTIONS_PER_QUIZ = 10
export const MATCHING_PAIRS = 6

export type ChoiceQuestion = { card: QuizCard; options: string[]; answer: string }

export function buildChoiceQuestions(
  cards: QuizCard[],
  random: Random,
  count = QUESTIONS_PER_QUIZ,
): ChoiceQuestion[] {
  const uniqueBacks = Array.from(new Set(cards.map((card) => card.back)))
  return shuffle(cards, random)
    .slice(0, count)
    .map((card) => {
      const distractors = shuffle(
        uniqueBacks.filter((back) => back !== card.back),
        random,
      ).slice(0, 3)
      return { card, options: shuffle([card.back, ...distractors], random), answer: card.back }
    })
}

export type TrueFalseQuestion = { card: QuizCard; shownBack: string; isTrue: boolean }

export function buildTrueFalseQuestions(
  cards: QuizCard[],
  random: Random,
  count = QUESTIONS_PER_QUIZ,
): TrueFalseQuestion[] {
  return shuffle(cards, random)
    .slice(0, count)
    .map((card) => {
      const others = cards.filter((other) => other.back !== card.back)
      const showTrue = others.length === 0 || random() < 0.5
      const shownBack = showTrue ? card.back : (shuffle(others, random)[0]?.back ?? card.back)
      return { card, shownBack, isTrue: shownBack === card.back }
    })
}

export function buildTypingQuestions(cards: QuizCard[], random: Random, count = QUESTIONS_PER_QUIZ) {
  return shuffle(cards, random).slice(0, count)
}

export type MatchingRound = { pairs: QuizCard[]; fronts: QuizCard[]; backs: QuizCard[] }

export function buildMatchingRound(cards: QuizCard[], random: Random, pairs = MATCHING_PAIRS): MatchingRound {
  const seen = new Set<string>()
  const distinct = shuffle(cards, random).filter((card) => {
    if (seen.has(card.front) || seen.has(`back:${card.back}`)) return false
    seen.add(card.front)
    seen.add(`back:${card.back}`)
    return true
  })
  const chosen = distinct.slice(0, pairs)
  return { pairs: chosen, fronts: shuffle(chosen, random), backs: shuffle(chosen, random) }
}

export function normalizeAnswer(text: string) {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\s.,;:!?'"“”‘’()[\]{}\-–—_/\\]+/g, '')
}

export function editDistance(a: string, b: string) {
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = previous[0] ?? 0
    previous[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const above = previous[j] ?? 0
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      previous[j] = Math.min(above + 1, (previous[j - 1] ?? 0) + 1, diagonal + cost)
      diagonal = above
    }
  }
  return previous[b.length] ?? 0
}

export type TypedVerdict = 'correct' | 'almost' | 'wrong'

export function checkTypedAnswer(typed: string, answer: string): TypedVerdict {
  const given = normalizeAnswer(typed)
  const expected = normalizeAnswer(answer)
  if (!given) return 'wrong'
  if (given === expected) return 'correct'
  const allowedSlips = expected.length >= 12 ? 2 : expected.length >= 5 ? 1 : 0
  return editDistance(given, expected) <= allowedSlips ? 'almost' : 'wrong'
}
