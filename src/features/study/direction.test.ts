import { cardSides } from './direction'

const card = { id: 'card-1', front: 'ไมโทคอนเดรีย', back: 'สร้าง ATP' }

describe('cardSides', () => {
  it('asks the front by default and the back when reversed', () => {
    expect(cardSides(card, 'front')).toMatchObject({ question: 'ไมโทคอนเดรีย', answer: 'สร้าง ATP' })
    expect(cardSides(card, 'back')).toMatchObject({ question: 'สร้าง ATP', answer: 'ไมโทคอนเดรีย' })
  })

  it('mixes directions but keeps each card stable', () => {
    const ids = Array.from({ length: 40 }, (_, index) => `card-${index}`)
    const flips = ids.map((id) => cardSides({ ...card, id }, 'mixed').reversed)
    expect(flips.some(Boolean)).toBe(true)
    expect(flips.some((value) => !value)).toBe(true)
    expect(cardSides(card, 'mixed')).toEqual(cardSides(card, 'mixed'))
  })
})
