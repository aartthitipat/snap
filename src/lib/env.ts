import { z } from 'zod'

const PLACEHOLDER_MARKERS = ['your-project-ref', 'xxxxxxxx']

const notPlaceholder = (value: string) => !PLACEHOLDER_MARKERS.some((marker) => value.includes(marker))

const supabaseEnvSchema = z.object({
  VITE_SUPABASE_URL: z.url().startsWith('https://').refine(notPlaceholder),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(20).refine(notPlaceholder),
})

const turnstileEnvSchema = z.object({
  VITE_TURNSTILE_SITE_KEY: z.string().min(10),
})

export type SupabaseEnv = {
  url: string
  publishableKey: string
}

export function readSupabaseEnv(source: Record<string, unknown>): SupabaseEnv | null {
  const parsed = supabaseEnvSchema.safeParse(source)
  if (!parsed.success) return null
  return {
    url: parsed.data.VITE_SUPABASE_URL,
    publishableKey: parsed.data.VITE_SUPABASE_PUBLISHABLE_KEY,
  }
}

export function readTurnstileSiteKey(source: Record<string, unknown>): string | null {
  const parsed = turnstileEnvSchema.safeParse(source)
  return parsed.success ? parsed.data.VITE_TURNSTILE_SITE_KEY : null
}

export const turnstileSiteKey = readTurnstileSiteKey(import.meta.env)
