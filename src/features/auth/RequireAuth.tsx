import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { isSupabaseConfigured } from '../../lib/supabase'
import { AppShellSkeleton } from '../../components/Skeleton'
import { useAuth } from './authContext'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (!isSupabaseConfigured) return children

  if (isLoading) return <AppShellSkeleton />

  if (!user) {
    const from = `${location.pathname}${location.search}`
    return <Navigate to="/login" replace state={{ from }} />
  }

  return children
}
