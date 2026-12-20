import type { Session } from '@supabase/supabase-js'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { queryClient } from '../../lib/queryClient'
import { supabase } from '../../lib/supabase'
import { AuthContext, type AuthState } from './authContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(supabase !== null)
  const [isRecovery, setIsRecovery] = useState(false)

  useEffect(() => {
    if (!supabase) return

    let isActive = true

    supabase.auth.getSession().then(({ data }) => {
      if (!isActive) return
      setSession(data.session)
      setIsLoading(false)
    })

    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      setIsLoading(false)
      if (event === 'PASSWORD_RECOVERY') setIsRecovery(true)
      if (event === 'USER_UPDATED') setIsRecovery(false)
      if (event === 'SIGNED_OUT') {
        setIsRecovery(false)
        queryClient.clear()
      }
    })

    return () => {
      isActive = false
      data.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthState>(
    () => ({ session, user: session?.user ?? null, isLoading, isRecovery }),
    [session, isLoading, isRecovery],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
