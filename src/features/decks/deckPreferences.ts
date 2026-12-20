import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { requireSupabase } from '../../lib/requireSupabase'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from '../auth/authContext'

export const STUDY_DIRECTIONS = ['front', 'back', 'mixed'] as const
export const NEW_ORDERS = ['ordered', 'random'] as const

export const deckPreferencesSchema = z.object({
  newPerSession: z.coerce.number().int('ใส่เป็นจำนวนเต็ม').min(0, 'ต่ำสุด 0 ใบ').max(200, 'สูงสุด 200 ใบต่อรอบ'),
  newOrder: z.enum(NEW_ORDERS),
  direction: z.enum(STUDY_DIRECTIONS),
  retention: z.coerce.number().min(0.7, 'ต่ำสุด 70%').max(0.97, 'สูงสุด 97%'),
  autoSpeak: z.boolean(),
})

export type DeckPreferences = z.infer<typeof deckPreferencesSchema>

export const DEFAULT_DECK_PREFERENCES: DeckPreferences = {
  newPerSession: 20,
  newOrder: 'ordered',
  direction: 'front',
  retention: 0.9,
  autoSpeak: false,
}

type PreferenceRow = {
  deck_id: string
  new_per_session: number
  new_order: DeckPreferences['newOrder']
  direction: DeckPreferences['direction']
  retention: number | string
  auto_speak: boolean
}

const toPreferences = (row: PreferenceRow): DeckPreferences => ({
  newPerSession: row.new_per_session,
  newOrder: row.new_order,
  direction: row.direction,
  retention: Number(row.retention),
  autoSpeak: row.auto_speak,
})

export async function fetchAllDeckPreferences(): Promise<Map<string, DeckPreferences>> {
  const { data, error } = await requireSupabase()
    .from('deck_preferences')
    .select('deck_id, new_per_session, new_order, direction, retention, auto_speak')
    .returns<PreferenceRow[]>()
  if (error) throw error
  return new Map(data.map((row) => [row.deck_id, toPreferences(row)]))
}

export async function saveDeckPreferences(deckId: string, preferences: DeckPreferences) {
  const { error } = await requireSupabase().rpc('save_deck_preferences', {
    target_deck: deckId,
    new_per_session_value: preferences.newPerSession,
    new_order_value: preferences.newOrder,
    direction_value: preferences.direction,
    retention_value: preferences.retention,
    auto_speak_value: preferences.autoSpeak,
  })
  if (error) throw error
}

const preferenceKey = ['deck-preferences'] as const

export function useAllDeckPreferences() {
  const { user } = useAuth()
  return useQuery({
    queryKey: preferenceKey,
    enabled: isSupabaseConfigured && Boolean(user),
    queryFn: fetchAllDeckPreferences,
  })
}

export function useDeckPreferences(deckId: string | undefined) {
  const query = useAllDeckPreferences()
  return {
    ...query,
    preferences: (deckId && query.data?.get(deckId)) || DEFAULT_DECK_PREFERENCES,
  }
}

export function useSaveDeckPreferences(deckId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (preferences: DeckPreferences) => saveDeckPreferences(deckId, preferences),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: preferenceKey }),
  })
}
