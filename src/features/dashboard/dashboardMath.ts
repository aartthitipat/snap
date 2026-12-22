import type { DayCount } from './dashboardApi'

export const WEEKS_SHOWN = 12
const DAY_MS = 86_400_000

const parseDay = (day: string) => new Date(`${day}T00:00:00Z`)
const toDay = (date: Date) => date.toISOString().slice(0, 10)

export function addDays(day: string, amount: number) {
  return toDay(new Date(parseDay(day).getTime() + amount * DAY_MS))
}

export function formatDay(day: string, options: Intl.DateTimeFormatOptions) {
  return parseDay(day).toLocaleDateString('th-TH', { ...options, timeZone: 'UTC' })
}

const shortWeekdays = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.']

export function shortWeekday(day: string) {
  return shortWeekdays[parseDay(day).getUTCDay()] ?? ''
}

export type HeatCell = { day: string; count: number; level: 0 | 1 | 2 | 3 | 4; isFuture: boolean }

export function heatLevel(count: number, goal: number): HeatCell['level'] {
  if (count <= 0) return 0
  const share = count / Math.max(goal, 1)
  if (share >= 1) return 4
  if (share >= 0.66) return 3
  if (share >= 0.33) return 2
  return 1
}

export function buildWeeks(activity: DayCount[], today: string, goal: number): HeatCell[][] {
  const counts = new Map(activity.map((item) => [item.day, item.count]))
  const weekday = (parseDay(today).getUTCDay() + 6) % 7
  const start = addDays(today, -weekday - (WEEKS_SHOWN - 1) * 7)
  return Array.from({ length: WEEKS_SHOWN }, (_, week) =>
    Array.from({ length: 7 }, (_unused, dayIndex) => {
      const day = addDays(start, week * 7 + dayIndex)
      const count = counts.get(day) ?? 0
      return { day, count, level: heatLevel(count, goal), isFuture: day > today }
    }),
  )
}

export function monthLabels(weeks: HeatCell[][]) {
  let previous = ''
  return weeks.map((week, index) => {
    const month = week[0]?.day.slice(0, 7) ?? ''
    const isNew = month !== previous
    previous = month
    const next = weeks[index + 1]?.[0]?.day.slice(0, 7)
    if (!isNew || (index === 0 && next !== undefined && next !== month)) return ''
    return formatDay(week[0]?.day ?? '', { month: 'short' })
  })
}

export function greeting(hour: number) {
  if (hour < 5) return 'ดึกแล้วนะ'
  if (hour < 12) return 'สวัสดีตอนเช้า'
  if (hour < 17) return 'สวัสดีตอนบ่าย'
  if (hour < 21) return 'สวัสดีตอนเย็น'
  return 'สวัสดีตอนค่ำ'
}

export function percent(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 100) : null
}

export function encouragement(done: number, goal: number, streak: number, due: number) {
  if (done >= goal) return 'ครบเป้าวันนี้แล้ว เก่งมาก พักได้เลย'
  if (done === 0 && streak > 0) return `ทบทวนวันนี้อีกสักใบ เพื่อรักษาสถิติ ${streak} วันติด`
  if (done > 0) return `อีก ${goal - done} ใบก็ครบเป้าวันนี้`
  if (due === 0) return 'ไม่มีการ์ดค้าง จะเรียนใบใหม่หรือพักก็ได้'
  return 'เริ่มแค่ 5 ใบก่อนก็ได้ ใช้เวลาไม่ถึง 2 นาที'
}

export const goalChoices = [5, 10, 20, 30, 50, 100, 200]

export function goalOptions(current: number) {
  return goalChoices.includes(current) ? goalChoices : [...goalChoices, current].sort((a, b) => a - b)
}
