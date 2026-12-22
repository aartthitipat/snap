import { z } from 'zod'
import { requireSupabase } from '../../lib/requireSupabase'

const dayCountSchema = z.object({ day: z.string(), count: z.number() })

const dashboardSchema = z.object({
  today: z.string(),
  activity: z.array(dayCountSchema),
  recent_total: z.number(),
  recent_remembered: z.number(),
  learned: z.number(),
  forecast: z.array(dayCountSchema),
  weak_cards: z.array(
    z.object({
      card_id: z.string(),
      deck_id: z.string(),
      front: z.string(),
      back: z.string(),
      lapses: z.number(),
    }),
  ),
  quizzes: z.array(
    z.object({
      id: z.union([z.string(), z.number()]),
      deck_id: z.string(),
      deck_title: z.string(),
      mode: z.string(),
      score: z.number(),
      total: z.number(),
      taken_at: z.string(),
    }),
  ),
  has_reviewed: z.boolean(),
  has_shared: z.boolean(),
})

export type DashboardData = z.infer<typeof dashboardSchema>
export type DayCount = z.infer<typeof dayCountSchema>
export type WeakCard = DashboardData['weak_cards'][number]
export type RecentQuiz = DashboardData['quizzes'][number]

export async function fetchDashboard(): Promise<DashboardData> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Bangkok'
  const { data, error } = await requireSupabase().rpc('my_dashboard', { time_zone: timeZone })
  if (error) throw error
  return dashboardSchema.parse(data)
}
