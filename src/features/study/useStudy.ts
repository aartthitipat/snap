import { useQuery } from '@tanstack/react-query'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from '../auth/authContext'
import { fetchDueCounts, fetchStudySet, fetchStudyStats } from './studyApi'

export const studyKeys = {
  all: ['study'] as const,
  set: (deckId: string) => ['study', 'set', deckId] as const,
  due: ['study', 'due'] as const,
  stats: ['study', 'stats'] as const,
  dashboard: ['study', 'dashboard'] as const,
}

export function useStudySet(deckId: string | undefined) {
  return useQuery({
    queryKey: studyKeys.set(deckId ?? ''),
    enabled: isSupabaseConfigured && Boolean(deckId),
    queryFn: () => fetchStudySet(deckId ?? ''),
    staleTime: 0,
  })
}

export function useDueCounts() {
  const { user } = useAuth()
  return useQuery({
    queryKey: studyKeys.due,
    enabled: isSupabaseConfigured && Boolean(user),
    queryFn: fetchDueCounts,
  })
}

export function useStudyStats() {
  const { user } = useAuth()
  return useQuery({
    queryKey: studyKeys.stats,
    enabled: isSupabaseConfigured && Boolean(user),
    queryFn: fetchStudyStats,
  })
}
