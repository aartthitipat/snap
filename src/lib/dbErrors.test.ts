import { describeSaveError } from './dbErrors'

describe('describeSaveError', () => {
  it('turns database limit errors into Thai messages', () => {
    expect(describeSaveError({ message: 'card_limit_reached' }, 'x')).toContain('2,000')
    expect(describeSaveError({ message: 'deck_limit_reached' }, 'x')).toContain('300')
  })

  it('falls back for anything else', () => {
    expect(describeSaveError(new Error('network down'), 'ลองใหม่')).toBe('ลองใหม่')
    expect(describeSaveError(null, 'ลองใหม่')).toBe('ลองใหม่')
  })
})
