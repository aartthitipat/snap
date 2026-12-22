import type { AdminAction } from './adminApi'

export const FREE_DATABASE_BYTES = 500 * 1024 * 1024
export const FREE_MONTHLY_USERS = 50_000

const DAY_MS = 86_400_000
const PERMANENT_DAYS = 3650

export const suspensionChoices = [
  { days: 1, label: '1 วัน' },
  { days: 7, label: '7 วัน' },
  { days: 30, label: '30 วัน' },
  { days: 36500, label: 'ถาวร (จนกว่าจะยกเลิก)' },
]

export function formatBytes(bytes: number) {
  const megabytes = bytes / 1024 / 1024
  return `${megabytes < 10 ? megabytes.toFixed(1) : Math.round(megabytes).toLocaleString('th-TH')} MB`
}

export function usageShare(used: number, limit: number) {
  const share = Math.min(Math.max((used / limit) * 100, 0), 100)
  const level = share >= 90 ? 'critical' : share >= 70 ? 'warning' : 'ok'
  return { share, level } as const
}

export function formatShare(share: number) {
  if (share > 0 && share < 0.1) return 'น้อยกว่า 0.1%'
  return `${share < 10 ? Number(share.toFixed(1)) : Math.round(share)}%`
}

export function describeChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 'ยังไม่มีข้อมูลสัปดาห์ก่อน' : 'สัปดาห์ก่อนยังไม่มี'
  const change = Math.round(((current - previous) / previous) * 100)
  if (change === 0) return 'เท่ากับสัปดาห์ก่อน'
  return `${change > 0 ? 'เพิ่มขึ้น' : 'ลดลง'} ${Math.abs(change)}% จากสัปดาห์ก่อน`
}

export function describeSuspension(until: string, now = new Date()) {
  const end = new Date(until)
  if (end.getTime() - now.getTime() > PERMANENT_DAYS * DAY_MS) return 'ระงับถาวร'
  return `ระงับถึง ${end.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })}`
}

export function describeLastSeen(iso: string | null, now = new Date()) {
  if (!iso) return 'ยังไม่เคยเข้าสู่ระบบ'
  const hours = (now.getTime() - new Date(iso).getTime()) / 3_600_000
  if (hours < 1) return 'เข้าสู่ระบบเมื่อครู่นี้'
  if (hours < 24) return `เข้าสู่ระบบ ${Math.floor(hours)} ชั่วโมงก่อน`
  if (hours < 24 * 30) return `เข้าสู่ระบบ ${Math.floor(hours / 24)} วันก่อน`
  return `เข้าสู่ระบบ ${new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })}`
}

export function describeAction({ action, detail, target_name: target }: AdminAction) {
  const name = target ?? 'บัญชีที่ลบไปแล้ว'
  switch (action) {
    case 'suspend':
      return `ระงับ ${name} ${detail === 'permanent' ? 'ถาวร' : `${detail ?? '?'} วัน`}`
    case 'unsuspend':
      return `ยกเลิกการระงับ ${name}`
    case 'revoke_link':
      return `ปิดลิงก์แชร์ของ ${name}`
    case 'announce':
      return `ประกาศ “${detail ?? ''}”`
    case 'end_announcement':
      return 'หยุดประกาศ'
  }
}
