import { requireSupabase } from '../../lib/requireSupabase'

export type QuizMode = 'choice' | 'truefalse' | 'typing' | 'matching'

export async function saveQuizResult(result: {
  deckId: string
  mode: QuizMode
  score: number
  total: number
  durationSeconds: number
}) {
  const { error } = await requireSupabase()
    .from('quiz_results')
    .insert({
      deck_id: result.deckId,
      mode: result.mode,
      score: result.score,
      total: result.total,
      duration_seconds: Math.min(Math.max(Math.round(result.durationSeconds), 0), 86400),
    })
  if (error) throw error
}
