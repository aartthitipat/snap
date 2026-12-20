import styles from './StudyPage.module.css'
import { useStudyStats } from './useStudy'

export function StudyStatsPanel() {
  const { data: stats } = useStudyStats()

  return (
    <aside className={styles.aside} aria-label="สถิติการทบทวน">
      <section className={`card ${styles.statsCard}`}>
        <h2>วันนี้</h2>
        <div className={styles.stats}>
          <div>
            <strong>{stats?.reviewed_today ?? 0}</strong>
            <span>ทบทวนแล้ว</span>
          </div>
          <div>
            <strong>{stats?.streak_days ?? 0}</strong>
            <span>วันติดกัน</span>
          </div>
          <div>
            <strong>{stats?.due_now ?? 0}</strong>
            <span>ถึงรอบ</span>
          </div>
        </div>
      </section>
      <section className={`card ${styles.statsCard}`}>
        <h2>ปุ่มลัด</h2>
        <ul className={styles.shortcuts}>
          <li>
            <kbd>Space</kbd> พลิกการ์ด
          </li>
          <li>
            <kbd>1</kbd>–<kbd>4</kbd> ให้คะแนนความจำ
          </li>
          <li>
            <kbd>S</kbd> อ่านออกเสียง
          </li>
        </ul>
      </section>
    </aside>
  )
}
