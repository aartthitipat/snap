import type { Session, User } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

export type AuthState = {
  session: Session | null
  user: User | null
  isLoading: boolean
  isRecovery: boolean
}

export const AuthContext = createContext<AuthState>({
  session: null,
  user: null,
  isLoading: true,
  isRecovery: false,
})

export function useAuth() {
  return useContext(AuthContext)
}
