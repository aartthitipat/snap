export const DEFAULT_AFTER_LOGIN = '/dashboard'

const MAX_PATH_LENGTH = 300
const SAFE_PATH = /^\/(?![/\\])[A-Za-z0-9\-._~/?=&%]*$/

export function safeNextPath(value: unknown, fallback = DEFAULT_AFTER_LOGIN) {
  if (typeof value !== 'string' || value.length > MAX_PATH_LENGTH) return fallback
  if (!SAFE_PATH.test(value)) return fallback
  if (/%(2f|5c)/i.test(value.slice(0, 4))) return fallback
  return value
}
