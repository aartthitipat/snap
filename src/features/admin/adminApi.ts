import { z } from 'zod'
import { requireSupabase } from '../../lib/requireSupabase'

const overviewSchema = z.object({
  today: z.string(),
  days: z.array(z.object({ day: z.string(), reviews: z.number(), active: z.number(), signups: z.number() })),
  users: z.number(),
  users_new_week: z.number(),
  active_week: z.number(),
  active_month: z.number(),
  reviews_week: z.number(),
  reviews_previous_week: z.number(),
  decks: z.number(),
  cards: z.number(),
  open_links: z.number(),
  suspended: z.number(),
  database_bytes: z.number(),
})

const usersSchema = z.object({
  total: z.number(),
  users: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      email: z.string().nullable(),
      joined_at: z.string(),
      last_sign_in_at: z.string().nullable(),
      suspended_until: z.string().nullable(),
      is_admin: z.boolean(),
      decks: z.number(),
      reviews_month: z.number(),
    }),
  ),
})

const linksSchema = z.object({
  total: z.number(),
  links: z.array(
    z.object({
      id: z.string(),
      deck_title: z.string(),
      owner_name: z.string(),
      role: z.enum(['viewer', 'copier', 'editor']),
      friends_only: z.boolean(),
      use_count: z.number(),
      max_uses: z.number().nullable(),
      expires_at: z.string(),
    }),
  ),
})

const actionsSchema = z.array(
  z.object({
    id: z.number(),
    action: z.enum(['suspend', 'unsuspend', 'revoke_link', 'announce', 'end_announcement']),
    detail: z.string().nullable(),
    created_at: z.string(),
    admin_name: z.string().nullable(),
    target_name: z.string().nullable(),
  }),
)

export type AdminOverviewData = z.infer<typeof overviewSchema>
export type AdminDay = AdminOverviewData['days'][number]
export type AdminUser = z.infer<typeof usersSchema>['users'][number]
export type AdminLink = z.infer<typeof linksSchema>['links'][number]
export type AdminAction = z.infer<typeof actionsSchema>[number]
export type AnnouncementTone = 'info' | 'warning'

export const PAGE_SIZE = 20

async function call(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
  const { data, error } = await requireSupabase().rpc(name, args)
  if (error) throw error
  return data
}

export async function fetchOverview() {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Bangkok'
  return overviewSchema.parse(await call('admin_overview', { time_zone: timeZone }))
}

export async function fetchUsers(search: string, onlySuspended: boolean, page: number) {
  return usersSchema.parse(
    await call('admin_list_users', {
      search,
      only_suspended: onlySuspended,
      page_offset: page * PAGE_SIZE,
    }),
  )
}

export async function setSuspension(userId: string, days: number | null) {
  const result = await call('admin_set_suspension', { target: userId, suspend_days: days })
  if (result !== 'suspended' && result !== 'lifted') throw new Error(String(result))
}

export async function fetchLinks(page: number) {
  return linksSchema.parse(await call('admin_list_links', { page_offset: page * PAGE_SIZE }))
}

export async function revokeLink(linkId: string) {
  await call('admin_revoke_link', { link_id: linkId })
}

export async function announce(input: { message: string; tone: AnnouncementTone; hours: number }) {
  await call('admin_announce', {
    new_message: input.message,
    new_tone: input.tone,
    live_hours: input.hours,
  })
}

export async function endAnnouncement() {
  await call('admin_end_announcement')
}

export async function fetchActions() {
  return actionsSchema.parse(await call('admin_recent_actions'))
}
