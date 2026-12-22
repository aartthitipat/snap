import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useAuth } from './authContext'

export type Profile = {
  id: string
  display_name: string
  friend_code: string
  daily_goal: number
  tutorial_done: boolean
}

export type ProfileSettings = Partial<Pick<Profile, 'daily_goal' | 'tutorial_done'>>

export function useProfile() {
  const { user } = useAuth()

  return useQuery({
    queryKey: ['profile', user?.id],
    enabled: Boolean(supabase && user),
    queryFn: async (): Promise<Profile> => {
      if (!supabase || !user) throw new Error('not_signed_in')
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, friend_code, daily_goal, tutorial_done')
        .eq('id', user.id)
        .single()
      if (error) throw error
      return data
    },
  })
}

export function useProfileSettings() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const queryKey = ['profile', user?.id]

  return useMutation({
    mutationFn: async (settings: ProfileSettings) => {
      if (!supabase || !user) throw new Error('not_signed_in')
      const { error } = await supabase.from('profiles').update(settings).eq('id', user.id)
      if (error) throw error
    },
    onMutate: (settings) => {
      const previous = queryClient.getQueryData<Profile>(queryKey)
      if (previous) queryClient.setQueryData<Profile>(queryKey, { ...previous, ...settings })
      return { previous }
    },
    onError: (_error, _settings, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous)
    },
  })
}
