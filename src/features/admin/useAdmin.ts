import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isSupabaseConfigured } from '../../lib/supabase'
import { announcementKey } from '../announcements/useAnnouncement'
import {
  announce,
  endAnnouncement,
  fetchActions,
  fetchLinks,
  fetchOverview,
  fetchUsers,
  revokeLink,
  setSuspension,
} from './adminApi'

const adminKey = ['admin'] as const

export function useAdminOverview() {
  return useQuery({
    queryKey: [...adminKey, 'overview'],
    queryFn: fetchOverview,
    enabled: isSupabaseConfigured,
  })
}

export function useAdminUsers(search: string, onlySuspended: boolean, page: number) {
  return useQuery({
    queryKey: [...adminKey, 'users', search, onlySuspended, page],
    queryFn: () => fetchUsers(search, onlySuspended, page),
    enabled: isSupabaseConfigured,
    placeholderData: keepPreviousData,
  })
}

export function useAdminLinks(page: number) {
  return useQuery({
    queryKey: [...adminKey, 'links', page],
    queryFn: () => fetchLinks(page),
    enabled: isSupabaseConfigured,
    placeholderData: keepPreviousData,
  })
}

export function useAdminActions() {
  return useQuery({
    queryKey: [...adminKey, 'actions'],
    queryFn: fetchActions,
    enabled: isSupabaseConfigured,
  })
}

export function useAdminMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: adminKey })
  const refreshBanner = async () => {
    await Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: announcementKey })])
  }

  return {
    suspension: useMutation({
      mutationFn: ({ userId, days }: { userId: string; days: number | null }) => setSuspension(userId, days),
      onSuccess: refresh,
    }),
    revoke: useMutation({ mutationFn: revokeLink, onSuccess: refresh }),
    announce: useMutation({ mutationFn: announce, onSuccess: refreshBanner }),
    end: useMutation({ mutationFn: endAnnouncement, onSuccess: refreshBanner }),
  }
}
