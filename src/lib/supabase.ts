import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { takeAuthRedirectErrorFromWindow } from './authRedirect'
import { readSupabaseEnv } from './env'

if (typeof window !== 'undefined') takeAuthRedirectErrorFromWindow()

const env = readSupabaseEnv(import.meta.env)

export const supabase: SupabaseClient | null = env
  ? createClient(env.url, env.publishableKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export const isSupabaseConfigured = supabase !== null
