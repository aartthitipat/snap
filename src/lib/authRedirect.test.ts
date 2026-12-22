import { cleanAuthRedirectUrl } from './authRedirect'

describe('cleanAuthRedirectUrl', () => {
  it('leaves normal urls untouched', () => {
    expect(cleanAuthRedirectUrl('http://localhost:5173/scan?code=abc')).toEqual({
      cleanedUrl: null,
      errorCode: null,
    })
  })

  it('drops a stale error but keeps a fresh code so login can finish', () => {
    const result = cleanAuthRedirectUrl(
      'http://localhost:5173/?code=470b&error=access_denied&error_description=',
    )
    expect(result.cleanedUrl).toBe('http://localhost:5173/?code=470b')
    expect(result.errorCode).toBeNull()
  })

  it('reports the error when there is no code', () => {
    const result = cleanAuthRedirectUrl('http://localhost:5173/?error=access_denied&error_description=')
    expect(result.cleanedUrl).toBe('http://localhost:5173/')
    expect(result.errorCode).toBe('access_denied')
  })

  it('also cleans errors sent in the hash', () => {
    const result = cleanAuthRedirectUrl('http://localhost:5173/#error=otp_expired&error_code=otp_expired')
    expect(result.cleanedUrl).toBe('http://localhost:5173/')
    expect(result.errorCode).toBe('otp_expired')
  })

  it('recognises a suspended account', () => {
    const result = cleanAuthRedirectUrl(
      'http://localhost:5173/?error=access_denied&error_code=user_banned&error_description=User+is+banned',
    )
    expect(result.cleanedUrl).toBe('http://localhost:5173/')
    expect(result.errorCode).toBe('user_banned')
  })
})
