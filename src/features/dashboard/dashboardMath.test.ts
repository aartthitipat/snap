import {
  addDays,
  buildWeeks,
  encouragement,
  goalOptions,
  greeting,
  heatLevel,
  monthLabels,
  percent,
} from './dashboardMath'

describe('dashboard maths', () => {
  it('builds 12 Monday-first weeks that end this week', () => {
    const weeks = buildWeeks([{ day: '2026-12-22', count: 20 }], '2026-12-22', 20)
    expect(weeks).toHaveLength(12)
    expect(weeks.every((week) => week.length === 7)).toBe(true)
    expect(weeks[0]?.[0]?.day).toBe('2026-10-05')
    expect(weeks[11]?.[0]?.day).toBe('2026-12-21')
    expect(weeks[11]?.[1]).toEqual({ day: '2026-12-22', count: 20, level: 4, isFuture: false })
    expect(weeks[11]?.[2]?.isFuture).toBe(true)
  })

  it('labels each month once', () => {
    const labels = monthLabels(buildWeeks([], '2026-12-22', 20)).filter(Boolean)
    expect(labels).toHaveLength(3)
  })

  it('scales the heat by the daily goal', () => {
    expect([0, 1, 7, 14, 20, 90].map((count) => heatLevel(count, 20))).toEqual([0, 1, 2, 3, 4, 4])
  })

  it('crosses month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('writes messages that match the situation', () => {
    expect(greeting(8)).toContain('เช้า')
    expect(encouragement(20, 20, 3, 5)).toContain('ครบเป้า')
    expect(encouragement(0, 20, 3, 5)).toContain('3 วันติด')
    expect(encouragement(12, 20, 3, 5)).toContain('8 ใบ')
  })

  it('handles empty data and custom goals', () => {
    expect(percent(0, 0)).toBeNull()
    expect(percent(2, 3)).toBe(67)
    expect(goalOptions(35)).toContain(35)
  })
})
