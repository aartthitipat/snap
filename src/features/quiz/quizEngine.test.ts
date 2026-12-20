import {
  buildChoiceQuestions,
  buildMatchingRound,
  buildTrueFalseQuestions,
  checkTypedAnswer,
  editDistance,
  seededRandom,
  shuffle,
} from './quizEngine'

const cards = [
  { id: '1', front: 'ไมโทคอนเดรีย', back: 'สร้างพลังงาน ATP' },
  { id: '2', front: 'ไรโบโซม', back: 'สังเคราะห์โปรตีน' },
  { id: '3', front: 'คลอโรพลาสต์', back: 'สังเคราะห์ด้วยแสง' },
  { id: '4', front: 'นิวเคลียส', back: 'เก็บ DNA' },
  { id: '5', front: 'กอลจิบอดี', back: 'บรรจุโปรตีนส่งออก' },
]

describe('shuffle', () => {
  it('keeps every item and is repeatable with the same seed', () => {
    const first = shuffle([1, 2, 3, 4, 5], seededRandom(7))
    const second = shuffle([1, 2, 3, 4, 5], seededRandom(7))
    expect(first).toEqual(second)
    expect([...first].sort()).toEqual([1, 2, 3, 4, 5])
  })
})

describe('buildChoiceQuestions', () => {
  it('gives four different options that include the answer', () => {
    const questions = buildChoiceQuestions(cards, seededRandom(1), 5)
    expect(questions).toHaveLength(5)
    for (const question of questions) {
      expect(question.options).toHaveLength(4)
      expect(new Set(question.options).size).toBe(4)
      expect(question.options).toContain(question.answer)
      expect(question.answer).toBe(question.card.back)
    }
  })

  it('works with a two-card deck', () => {
    const questions = buildChoiceQuestions(cards.slice(0, 2), seededRandom(2))
    expect(questions[0]?.options).toHaveLength(2)
  })
})

describe('buildTrueFalseQuestions', () => {
  it('marks each statement correctly', () => {
    for (const question of buildTrueFalseQuestions(cards, seededRandom(3), 5)) {
      expect(question.isTrue).toBe(question.shownBack === question.card.back)
    }
  })
})

describe('buildMatchingRound', () => {
  it('uses the same cards on both sides', () => {
    const round = buildMatchingRound(cards, seededRandom(4), 4)
    expect(round.pairs).toHaveLength(4)
    expect(round.fronts.map((card) => card.id).sort()).toEqual(round.backs.map((card) => card.id).sort())
  })
})

describe('checkTypedAnswer', () => {
  it('ignores spaces, case and punctuation', () => {
    expect(checkTypedAnswer('  เก็บ dna ', 'เก็บ DNA')).toBe('correct')
  })

  it('treats a one-letter slip in a longer answer as almost right', () => {
    expect(checkTypedAnswer('mitochondira', 'mitochondria')).toBe('almost')
  })

  it('rejects empty and wrong answers', () => {
    expect(checkTypedAnswer('', 'ATP')).toBe('wrong')
    expect(checkTypedAnswer('ADP', 'ATP')).toBe('wrong')
  })

  it('computes edit distance', () => {
    expect(editDistance('kitten', 'sitting')).toBe(3)
  })
})
