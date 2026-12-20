import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from '../auth/authContext'
import { deckKeys } from '../decks/useDecks'
import {
  blockUser,
  changeMemberRole,
  createInvite,
  listDeckMembers,
  listFriends,
  listInvites,
  removeFriend,
  removeMember,
  respondFriendRequest,
  revokeInvite,
  sendFriendRequest,
  type NewInvite,
  type ShareRole,
} from './friendsApi'

export const friendKeys = {
  list: ['friends'] as const,
  invites: (deckId: string | null) => ['invites', deckId ?? 'friend'] as const,
  members: (deckId: string) => ['members', deckId] as const,
}

export function useFriendList() {
  const { user } = useAuth()
  return useQuery({
    queryKey: friendKeys.list,
    enabled: isSupabaseConfigured && Boolean(user),
    queryFn: listFriends,
  })
}

export function useFriendActions() {
  const queryClient = useQueryClient()
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: friendKeys.list })
    void queryClient.invalidateQueries({ queryKey: deckKeys.all })
  }
  return {
    send: useMutation({ mutationFn: sendFriendRequest, onSuccess: refresh }),
    respond: useMutation({
      mutationFn: ({ userId, accept }: { userId: string; accept: boolean }) =>
        respondFriendRequest(userId, accept),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: removeFriend, onSuccess: refresh }),
    block: useMutation({ mutationFn: blockUser, onSuccess: refresh }),
  }
}

export function useInvites(deckId: string | null) {
  const { user } = useAuth()
  return useQuery({
    queryKey: friendKeys.invites(deckId),
    enabled: isSupabaseConfigured && Boolean(user),
    queryFn: () => listInvites(deckId),
  })
}

export function useInviteActions(deckId: string | null) {
  const queryClient = useQueryClient()
  const refresh = () => void queryClient.invalidateQueries({ queryKey: friendKeys.invites(deckId) })
  return {
    create: useMutation({ mutationFn: (invite: NewInvite) => createInvite(invite), onSuccess: refresh }),
    revoke: useMutation({ mutationFn: revokeInvite, onSuccess: refresh }),
  }
}

export function useDeckMembers(deckId: string) {
  return useQuery({
    queryKey: friendKeys.members(deckId),
    enabled: isSupabaseConfigured && Boolean(deckId),
    queryFn: () => listDeckMembers(deckId),
  })
}

export function useMemberActions(deckId: string) {
  const queryClient = useQueryClient()
  const refresh = () => void queryClient.invalidateQueries({ queryKey: friendKeys.members(deckId) })
  return {
    changeRole: useMutation({
      mutationFn: ({ userId, role }: { userId: string; role: ShareRole }) =>
        changeMemberRole(deckId, userId, role),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: (userId: string) => removeMember(deckId, userId), onSuccess: refresh }),
  }
}
