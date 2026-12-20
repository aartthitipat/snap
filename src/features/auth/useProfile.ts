import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useAuth } from './authContext'

export type Profile = {
  id: string
  display_name: string
  friend_code: string
}

export function useProfile() {
  const { user } = useAuth()

  return useQuery({
    queryKey: ['profile', user?.id],
    enabled: Boolean(supabase && user),
    queryFn: async (): Promise<Profile> => {
      if (!supabase || !user) throw new Error('not_signed_in')
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, friend_code')
        .eq('id', user.id)
        .single()
      if (error) throw error
      return data
    },
  })
}
