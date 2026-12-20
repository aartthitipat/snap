import { requireSupabase } from '../../lib/requireSupabase'

export const CLOSE_ACCOUNT_PHRASE = 'ลบบัญชี'

export type CloseResult = 'closed' | 'reauth_required' | 'confirm_mismatch'

export async function exportMyData(): Promise<unknown> {
  const { data, error } = await requireSupabase().rpc('export_my_data')
  if (error) throw error
  return data
}

export async function closeMyAccount(confirmText: string): Promise<CloseResult> {
  const { data, error } = await requireSupabase().rpc('close_my_account', { confirm_text: confirmText })
  if (error) throw error
  return data as CloseResult
}

export function exportFileName(now = new Date()) {
  const stamp = now.toISOString().slice(0, 10)
  return `snapcard-data-${stamp}.json`
}

export function downloadJson(data: unknown, fileName: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
