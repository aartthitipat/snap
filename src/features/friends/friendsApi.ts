import { requireSupabase } from '../../lib/requireSupabase'
import type { DeckRole } from '../decks/decksApi'

export type FriendStatus = 'pending' | 'accepted' | 'blocked'
export type FriendDirection = 'mutual' | 'incoming' | 'outgoing'

export type Friend = {
  userId: string
  displayName: string
  status: FriendStatus
  direction: FriendDirection
  since: string
}

export type FriendRequestResult =
  'requested' | 'pending' | 'accepted' | 'already_friends' | 'self' | 'not_found' | 'rate_limited'

export type ShareRole = Exclude<DeckRole, 'owner'>

export type InviteProblem = 'not_found' | 'revoked' | 'expired' | 'used_up' | 'friends_only'

export type InvitePreview = {
  kind: 'deck' | 'friend' | null
  problem: InviteProblem | null
  inviterName: string | null
  deckTitle: string | null
  deckSubject: string | null
  cardCount: number | null
  role: ShareRole | null
}

export type AcceptResult = {
  kind: 'deck' | 'friend' | null
  result: 'joined' | 'already_member' | 'own_invite' | 'rate_limited' | InviteProblem
  deckId: string | null
}

export type InviteSummary = {
  id: string
  kind: 'deck' | 'friend'
  deckId: string | null
  role: ShareRole | null
  friendsOnly: boolean
  expiresAt: string
  maxUses: number | null
  useCount: number
  revokedAt: string | null
  createdAt: string
}

export type DeckMember = {
  userId: string
  displayName: string
  role: ShareRole
  joinedAt: string
}

export type NewInvite = {
  deckId: string | null
  role: ShareRole | null
  friendsOnly: boolean
  hours: number
  maxUses: number | null
}

export async function listFriends(): Promise<Friend[]> {
  const { data, error } = await requireSupabase().rpc('my_friends')
  if (error) throw error
  const rows = (data ?? []) as {
    user_id: string
    display_name: string
    status: FriendStatus
    direction: FriendDirection
    since: string
  }[]
  return rows.map((row) => ({
    userId: row.user_id,
    displayName: row.display_name,
    status: row.status,
    direction: row.direction,
    since: row.since,
  }))
}

export async function sendFriendRequest(code: string): Promise<FriendRequestResult> {
  const { data, error } = await requireSupabase().rpc('send_friend_request', { code })
  if (error) throw error
  return data as FriendRequestResult
}

export async function respondFriendRequest(userId: string, accept: boolean) {
  const { error } = await requireSupabase().rpc('respond_friend_request', { other: userId, accept })
  if (error) throw error
}

export async function removeFriend(userId: string) {
  const { error } = await requireSupabase().rpc('remove_friend', { other: userId })
  if (error) throw error
}

export async function blockUser(userId: string) {
  const { error } = await requireSupabase().rpc('block_user', { other: userId })
  if (error) throw error
}

export async function updateDisplayName(userId: string, displayName: string) {
  const { error } = await requireSupabase()
    .from('profiles')
    .update({ display_name: displayName })
    .eq('id', userId)
  if (error) throw error
}

export async function createInvite(invite: NewInvite): Promise<{ token: string; expiresAt: string }> {
  const { data, error } = await requireSupabase()
    .rpc('create_invite', {
      invite_deck: invite.deckId,
      invite_role: invite.role,
      invite_friends_only: invite.friendsOnly,
      invite_hours: invite.hours,
      invite_max_uses: invite.maxUses,
    })
    .single<{ token: string; invite_id: string; expires_at: string }>()
  if (error) throw error
  return { token: data.token, expiresAt: data.expires_at }
}

export async function previewInvite(token: string): Promise<InvitePreview> {
  const { data, error } = await requireSupabase().rpc('preview_invite', { raw_token: token }).maybeSingle<{
    kind: InvitePreview['kind']
    problem: InviteProblem | null
    inviter_name: string | null
    deck_title: string | null
    deck_subject: string | null
    card_count: number | null
    role: ShareRole | null
  }>()
  if (error) throw error
  if (!data)
    return {
      kind: null,
      problem: 'not_found',
      inviterName: null,
      deckTitle: null,
      deckSubject: null,
      cardCount: null,
      role: null,
    }
  return {
    kind: data.kind,
    problem: data.problem,
    inviterName: data.inviter_name,
    deckTitle: data.deck_title,
    deckSubject: data.deck_subject,
    cardCount: data.card_count,
    role: data.role,
  }
}

export async function acceptInvite(token: string): Promise<AcceptResult> {
  const { data, error } = await requireSupabase()
    .rpc('accept_invite', { raw_token: token })
    .single<{ kind: AcceptResult['kind']; result: AcceptResult['result']; deck_id: string | null }>()
  if (error) throw error
  return { kind: data.kind, result: data.result, deckId: data.deck_id }
}

export async function listInvites(deckId: string | null): Promise<InviteSummary[]> {
  let query = requireSupabase()
    .from('invites')
    .select('id, kind, deck_id, role, friends_only, expires_at, max_uses, use_count, revoked_at, created_at')
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
  query = deckId ? query.eq('deck_id', deckId) : query.eq('kind', 'friend')
  const { data, error } = await query.returns<
    {
      id: string
      kind: 'deck' | 'friend'
      deck_id: string | null
      role: ShareRole | null
      friends_only: boolean
      expires_at: string
      max_uses: number | null
      use_count: number
      revoked_at: string | null
      created_at: string
    }[]
  >()
  if (error) throw error
  return data.map((row) => ({
    id: row.id,
    kind: row.kind,
    deckId: row.deck_id,
    role: row.role,
    friendsOnly: row.friends_only,
    expiresAt: row.expires_at,
    maxUses: row.max_uses,
    useCount: row.use_count,
    revokedAt: row.revoked_at,
    createdAt: row.created_at,
  }))
}

export async function revokeInvite(inviteId: string) {
  const { error } = await requireSupabase()
    .from('invites')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', inviteId)
  if (error) throw error
}

export async function listDeckMembers(deckId: string): Promise<DeckMember[]> {
  const { data, error } = await requireSupabase().rpc('deck_member_list', { target_deck: deckId })
  if (error) throw error
  const rows = (data ?? []) as { user_id: string; display_name: string; role: ShareRole; joined_at: string }[]
  return rows.map((row) => ({
    userId: row.user_id,
    displayName: row.display_name,
    role: row.role,
    joinedAt: row.joined_at,
  }))
}

export async function changeMemberRole(deckId: string, userId: string, role: ShareRole) {
  const { error } = await requireSupabase()
    .from('deck_members')
    .update({ role })
    .eq('deck_id', deckId)
    .eq('user_id', userId)
  if (error) throw error
}

export async function removeMember(deckId: string, userId: string) {
  const { error } = await requireSupabase()
    .from('deck_members')
    .delete()
    .eq('deck_id', deckId)
    .eq('user_id', userId)
  if (error) throw error
}

export async function copyDeck(deckId: string): Promise<string> {
  const { data, error } = await requireSupabase().rpc('copy_deck', { source_deck: deckId })
  if (error) throw error
  return data as string
}
