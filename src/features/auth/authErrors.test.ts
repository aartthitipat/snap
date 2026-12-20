import { translateAuthError } from './authErrors'

describe('translateAuthError', () => {
  it('translates known Supabase codes', () => {
    expect(translateAuthError({ code: 'invalid_credentials' })).toBe('อีเมลหรือรหัสผ่านไม่ถูกต้อง')
  })

  it('treats status 429 as rate limited', () => {
    expect(translateAuthError({ status: 429 })).toContain('รอสักครู่')
  })

  it('falls back to a generic message', () => {
    expect(translateAuthError(new Error('boom'))).toBe('เกิดข้อผิดพลาด ลองใหม่อีกครั้ง')
  })
})
