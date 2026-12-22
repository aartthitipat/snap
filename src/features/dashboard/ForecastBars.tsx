import type { DayCount } from './dashboardApi'
import { shortWeekday } from './dashboardMath'
import styles from './DashboardPage.module.css'

export function ForecastBars({ forecast }: { forecast: DayCount[] }) {
  const highest = Math.max(1, ...forecast.map((item) => item.count))
  const total = forecast.reduce((sum, item) => sum + item.count, 0)

  return (
    <section className={`card ${styles.forecast}`} aria-labelledby="forecast-title">
      <div className={styles.cardHead}>
        <h2 id="forecast-title">7 วันข้างหน้า</h2>
        <p className={styles.readout}>
          ถึงรอบรวม <strong>{total.toLocaleString('th-TH')} ใบ</strong>
        </p>
      </div>
      <ol className={styles.bars}>
        {forecast.map((item, index) => (
          <li key={item.day}>
            <span className={styles.barValue}>
              {item.count.toLocaleString('th-TH')}
              <span className="visually-hidden"> ใบ</span>
            </span>
            <span className={styles.barSlot} aria-hidden="true">
              <i
                className="stagger"
                style={{ height: `${(item.count / highest) * 100}%`, '--i': index } as React.CSSProperties}
              />
            </span>
            <span className={styles.barDay}>{index === 0 ? 'วันนี้' : shortWeekday(item.day)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
