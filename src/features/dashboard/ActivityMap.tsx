import { useMemo, useState } from 'react'
import type { DayCount } from './dashboardApi'
import { buildWeeks, formatDay, monthLabels, type HeatCell } from './dashboardMath'
import styles from './DashboardPage.module.css'

const dayNames = ['จ', '', 'พ', '', 'ศ', '', 'อา']
const levels = [0, 1, 2, 3, 4] as const

const longDay = (day: string) => formatDay(day, { weekday: 'short', day: 'numeric', month: 'short' })

export function ActivityMap({
  activity,
  today,
  goal,
}: {
  activity: DayCount[]
  today: string
  goal: number
}) {
  const weeks = useMemo(() => buildWeeks(activity, today, goal), [activity, today, goal])
  const months = useMemo(() => monthLabels(weeks), [weeks])
  const [active, setActive] = useState<HeatCell | null>(null)
  const days = weeks.flat().filter((cell) => cell.count > 0 && !cell.isFuture)
  const total = days.reduce((sum, cell) => sum + cell.count, 0)

  return (
    <section className={`card ${styles.activity}`} aria-labelledby="activity-title">
      <div className={styles.cardHead}>
        <h2 id="activity-title">12 สัปดาห์ที่ผ่านมา</h2>
        <p className={styles.readout}>
          {active ? (
            <>
              {longDay(active.day)} · <strong>{active.count} ใบ</strong>
            </>
          ) : (
            <>
              ทบทวน {days.length} วัน · <strong>{total.toLocaleString('th-TH')} ใบ</strong>
            </>
          )}
        </p>
      </div>
      <div className={styles.heat} aria-hidden="true" onPointerLeave={() => setActive(null)}>
        <div className={styles.heatDays}>
          {dayNames.map((name, index) => (
            <span key={index} style={{ gridRow: index + 2 }}>
              {name}
            </span>
          ))}
        </div>
        <div className={styles.heatWeeks}>
          {weeks.map((week, index) => (
            <div key={week[0]?.day} className={styles.heatWeek}>
              <span className={styles.heatMonth}>{months[index]}</span>
              {week.map((cell) => (
                <i
                  key={cell.day}
                  data-level={cell.level}
                  data-future={cell.isFuture}
                  data-active={active?.day === cell.day}
                  onPointerEnter={() => setActive(cell.isFuture ? null : cell)}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className={styles.heatFoot}>
        <p className={styles.scale} aria-hidden="true">
          น้อย
          {levels.map((level) => (
            <i key={level} data-level={level} />
          ))}
          ครบเป้า
        </p>
        {days.length > 0 && (
          <details className={styles.table}>
            <summary>ดูเป็นตาราง</summary>
            <table>
              <thead>
                <tr>
                  <th scope="col">วัน</th>
                  <th scope="col">จำนวนใบ</th>
                </tr>
              </thead>
              <tbody>
                {days.toReversed().map((cell) => (
                  <tr key={cell.day}>
                    <td>{longDay(cell.day)}</td>
                    <td>{cell.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </div>
    </section>
  )
}
