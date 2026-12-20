import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './supabase'

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error('supabase_not_configured')
  return supabase
}
