import { useQuery } from '@tanstack/react-query'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from '../auth/authContext'
import { studyKeys } from '../study/useStudy'
import { fetchDashboard } from './dashboardApi'

export function useDashboard() {
  const { user } = useAuth()
  return useQuery({
    queryKey: studyKeys.dashboard,
    enabled: isSupabaseConfigured && Boolean(user),
    queryFn: fetchDashboard,
    staleTime: 0,
  })
}
