const ERROR_KEYS = ['error', 'error_code', 'error_description']

export type AuthRedirectCleanup = {
  cleanedUrl: string | null
  errorCode: string | null
}

export function cleanAuthRedirectUrl(href: string): AuthRedirectCleanup {
  const url = new URL(href)
  const hash = new URLSearchParams(url.hash.startsWith('#') ? url.hash.slice(1) : '')
  const isBanned = [url.searchParams, hash].some((params) => params.get('error_code') === 'user_banned')
  const errorCode = isBanned ? 'user_banned' : (url.searchParams.get('error') ?? hash.get('error'))

  if (!errorCode) return { cleanedUrl: null, errorCode: null }

  ERROR_KEYS.forEach((key) => {
    url.searchParams.delete(key)
    hash.delete(key)
  })
  const hashText = hash.toString()
  url.hash = hashText ? `#${hashText}` : ''

  const hasFreshCode = url.searchParams.has('code')
  return { cleanedUrl: url.toString(), errorCode: hasFreshCode ? null : errorCode }
}

const STORAGE_KEY = 'snapcard:auth-redirect-error'

export function takeAuthRedirectErrorFromWindow() {
  const { cleanedUrl, errorCode } = cleanAuthRedirectUrl(window.location.href)
  if (cleanedUrl) window.history.replaceState(window.history.state, '', cleanedUrl)
  if (errorCode) {
    try {
      sessionStorage.setItem(STORAGE_KEY, errorCode)
    } catch {
      return
    }
  }
}

export function readAndClearAuthRedirectError(): string | null {
  try {
    const value = sessionStorage.getItem(STORAGE_KEY)
    sessionStorage.removeItem(STORAGE_KEY)
    return value
  } catch {
    return null
  }
}
