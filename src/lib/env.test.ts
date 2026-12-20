import { readSupabaseEnv, readTurnstileSiteKey } from './env'

describe('readSupabaseEnv', () => {
  it('returns settings when url and key are valid', () => {
    const env = readSupabaseEnv({
      VITE_SUPABASE_URL: 'https://abc.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_1234567890abcdef',
    })
    expect(env).toEqual({ url: 'https://abc.supabase.co', publishableKey: 'sb_publishable_1234567890abcdef' })
  })

  it('rejects a url that is not https', () => {
    const env = readSupabaseEnv({
      VITE_SUPABASE_URL: 'http://abc.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_1234567890abcdef',
    })
    expect(env).toBeNull()
  })

  it('rejects the placeholder values from .env.example', () => {
    const env = readSupabaseEnv({
      VITE_SUPABASE_URL: 'https://your-project-ref.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_xxxxxxxxxxxxxxxxxxxx',
    })
    expect(env).toBeNull()
  })

  it('returns null when settings are missing', () => {
    expect(readSupabaseEnv({})).toBeNull()
  })
})

describe('readTurnstileSiteKey', () => {
  it('returns null when the key is empty', () => {
    expect(readTurnstileSiteKey({ VITE_TURNSTILE_SITE_KEY: '' })).toBeNull()
  })

  it('returns the key when present', () => {
    expect(readTurnstileSiteKey({ VITE_TURNSTILE_SITE_KEY: '0x4AAAAAAAexample' })).toBe('0x4AAAAAAAexample')
  })
})
