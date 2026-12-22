import type { AdminAction } from './adminApi'
import {
  describeAction,
  describeChange,
  describeLastSeen,
  describeSuspension,
  formatBytes,
  formatShare,
  FREE_DATABASE_BYTES,
  usageShare,
} from './adminText'

const now = new Date('2026-12-22T08:00:00Z')

describe('admin text', () => {
  it('shows quota use and warns before it is full', () => {
    expect(formatBytes(13_481_651)).toBe('13 MB')
    expect(usageShare(13_481_651, FREE_DATABASE_BYTES).level).toBe('ok')
    expect(usageShare(80, 100).level).toBe('warning')
    expect(usageShare(140, 100)).toEqual({ share: 100, level: 'critical' })
    expect(formatShare(0.01)).toBe('น้อยกว่า 0.1%')
    expect(formatShare(2.57)).toBe('2.6%')
  })

  it('compares weeks without dividing by zero', () => {
    expect(describeChange(5, 0)).toContain('ยังไม่มี')
    expect(describeChange(15, 10)).toBe('เพิ่มขึ้น 50% จากสัปดาห์ก่อน')
    expect(describeChange(5, 10)).toBe('ลดลง 50% จากสัปดาห์ก่อน')
  })

  it('tells permanent and timed suspensions apart', () => {
    expect(describeSuspension('2126-11-28T00:00:00Z', now)).toBe('ระงับถาวร')
    expect(describeSuspension('2026-12-29T00:00:00Z', now)).toContain('29')
  })

  it('describes the last sign-in', () => {
    expect(describeLastSeen(null, now)).toContain('ยังไม่เคย')
    expect(describeLastSeen('2026-12-22T03:00:00Z', now)).toContain('5 ชั่วโมง')
    expect(describeLastSeen('2026-12-20T03:00:00Z', now)).toContain('2 วัน')
  })

  it('writes log entries, also for deleted accounts', () => {
    const base: AdminAction = {
      id: 1,
      action: 'suspend',
      detail: '7',
      created_at: '',
      admin_name: 'A',
      target_name: null,
    }
    expect(describeAction(base)).toBe('ระงับ บัญชีที่ลบไปแล้ว 7 วัน')
    expect(describeAction({ ...base, detail: 'permanent', target_name: 'B' })).toBe('ระงับ B ถาวร')
  })
})
