import { useQuery } from '@tanstack/react-query'
import { requireSupabase } from '../../lib/requireSupabase'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from '../auth/authContext'

export function useIsAdmin() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['is-admin', user?.id],
    enabled: isSupabaseConfigured && Boolean(user),
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('am_i_admin')
      if (error) throw error
      return data === true
    },
    staleTime: Infinity,
  })
}
