import { useQuery } from '@tanstack/react-query'
import { requireSupabase } from '../../lib/requireSupabase'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from '../auth/authContext'

const FIVE_MINUTES_MS = 300_000

export type Announcement = { id: string; message: string; tone: 'info' | 'warning'; ends_at: string }

export const announcementKey = ['announcement'] as const

export function useAnnouncement() {
  const { user } = useAuth()
  return useQuery({
    queryKey: announcementKey,
    enabled: isSupabaseConfigured && Boolean(user),
    queryFn: async (): Promise<Announcement | null> => {
      const { data, error } = await requireSupabase()
        .from('announcements')
        .select('id, message, tone, ends_at')
        .order('ends_at', { ascending: false })
        .limit(1)
        .returns<Announcement[]>()
      if (error) throw error
      return data[0] ?? null
    },
    staleTime: FIVE_MINUTES_MS,
  })
}
