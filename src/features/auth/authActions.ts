import { DEFAULT_AFTER_LOGIN, safeNextPath } from '../../lib/safePath'
import type { SupabaseClient } from '@supabase/supabase-js'
import { queryClient } from '../../lib/queryClient'
import { supabase } from '../../lib/supabase'

const AFTER_LOGIN_PATH = DEFAULT_AFTER_LOGIN
const RESET_PASSWORD_PATH = '/reset-password'

function requireClient(): SupabaseClient {
  if (!supabase) throw new Error('supabase_not_configured')
  return supabase
}

function appUrl(path: string) {
  return `${window.location.origin}${path}`
}

export async function signInWithEmail(email: string, password: string, captchaToken?: string) {
  const { error } = await requireClient().auth.signInWithPassword({
    email,
    password,
    options: { captchaToken },
  })
  if (error) throw error
}

export async function signUpWithEmail(
  displayName: string,
  email: string,
  password: string,
  captchaToken?: string,
) {
  const { error } = await requireClient().auth.signUp({
    email,
    password,
    options: {
      captchaToken,
      emailRedirectTo: appUrl(AFTER_LOGIN_PATH),
      data: { display_name: displayName },
    },
  })
  if (error) throw error
}

export async function sendMagicLink(email: string, captchaToken?: string) {
  const { error } = await requireClient().auth.signInWithOtp({
    email,
    options: {
      captchaToken,
      shouldCreateUser: false,
      emailRedirectTo: appUrl(AFTER_LOGIN_PATH),
    },
  })
  if (error) throw error
}

export async function signInWithGoogle(nextPath = AFTER_LOGIN_PATH) {
  const { error } = await requireClient().auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: appUrl(safeNextPath(nextPath, AFTER_LOGIN_PATH)),
      queryParams: { prompt: 'select_account' },
    },
  })
  if (error) throw error
}

export async function sendPasswordReset(email: string, captchaToken?: string) {
  const { error } = await requireClient().auth.resetPasswordForEmail(email, {
    captchaToken,
    redirectTo: appUrl(RESET_PASSWORD_PATH),
  })
  if (error) throw error
}

export async function updatePassword(password: string) {
  const { error } = await requireClient().auth.updateUser({ password })
  if (error) throw error
}

export async function signOut() {
  const { error } = await requireClient().auth.signOut()
  queryClient.clear()
  if (error) throw error
}
