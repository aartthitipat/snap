import { loginSchema, newPasswordSchema, signupSchema } from './authSchemas'

describe('signupSchema', () => {
  const valid = { displayName: ' Art ', email: 'Art@Example.com ', password: 'snapcard2026' }

  it('trims the name and lowercases the email', () => {
    const parsed = signupSchema.parse(valid)
    expect(parsed.displayName).toBe('Art')
    expect(parsed.email).toBe('art@example.com')
  })

  it('rejects a short password', () => {
    expect(signupSchema.safeParse({ ...valid, password: 'abc12' }).success).toBe(false)
  })

  it('rejects a password with no digits', () => {
    expect(signupSchema.safeParse({ ...valid, password: 'onlyletters' }).success).toBe(false)
  })

  it('rejects an empty display name', () => {
    expect(signupSchema.safeParse({ ...valid, displayName: '   ' }).success).toBe(false)
  })
})

describe('loginSchema', () => {
  it('rejects an invalid email', () => {
    expect(loginSchema.safeParse({ email: 'not-an-email', password: 'x' }).success).toBe(false)
  })
})

describe('newPasswordSchema', () => {
  it('requires both passwords to match', () => {
    const result = newPasswordSchema.safeParse({ password: 'snapcard2026', confirm: 'snapcard2025' })
    expect(result.success).toBe(false)
  })
})
