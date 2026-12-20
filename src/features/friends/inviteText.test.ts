import { formatExpiry, inviteUrl, isInviteToken } from './inviteText'

describe('invite helpers', () => {
  const token = 'a'.repeat(32) + '0123456789abcdef'.repeat(2)

  it('accepts only 64 lowercase hex characters', () => {
    expect(isInviteToken(token)).toBe(true)
    expect(isInviteToken(token.toUpperCase())).toBe(false)
    expect(isInviteToken(token.slice(1))).toBe(false)
    expect(isInviteToken('../../etc/passwd')).toBe(false)
    expect(isInviteToken(undefined)).toBe(false)
  })

  it('builds a link on the given origin', () => {
    expect(inviteUrl(token, 'https://snapcard.app')).toBe(`https://snapcard.app/i/${token}`)
  })

  it('describes how long a link stays valid', () => {
    const now = new Date('2026-12-20T00:00:00Z')
    expect(formatExpiry('2026-12-19T00:00:00Z', now)).toBe('หมดอายุแล้ว')
    expect(formatExpiry('2026-12-20T05:00:00Z', now)).toBe('หมดอายุใน 5 ชั่วโมง')
    expect(formatExpiry('2026-12-27T00:00:00Z', now)).toBe('หมดอายุใน 7 วัน')
  })
})
