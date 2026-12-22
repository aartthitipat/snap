import { useProfile, useProfileSettings } from '../auth/useProfile'
import { goalOptions } from './dashboardMath'
import styles from './DashboardPage.module.css'

const RADIUS = 52
const LENGTH = 2 * Math.PI * RADIUS

export function GoalRing({ done, goal }: { done: number; goal: number }) {
  const { data: profile } = useProfile()
  const { mutate, isError } = useProfileSettings()
  const share = Math.min(done / goal, 1)

  return (
    <section className={`card ${styles.goal}`} aria-labelledby="goal-title">
      <h2 id="goal-title">เป้าหมายวันนี้</h2>
      <div className={styles.ring}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r={RADIUS} className={styles.ringTrack} />
          {share > 0 && (
            <circle
              cx="60"
              cy="60"
              r={RADIUS}
              className={styles.ringValue}
              data-done={share === 1}
              strokeDasharray={LENGTH}
              strokeDashoffset={LENGTH * (1 - share)}
              transform="rotate(-90 60 60)"
            />
          )}
        </svg>
        <p>
          <strong>{done}</strong>
          <span>จาก {goal} ใบ</span>
        </p>
      </div>
      <label className={styles.goalPick}>
        ทบทวนวันละ
        <select
          className="input"
          value={goal}
          disabled={!profile}
          onChange={(event) => mutate({ daily_goal: Number(event.target.value) })}
        >
          {goalOptions(goal).map((value) => (
            <option key={value} value={value}>
              {value} ใบ
            </option>
          ))}
        </select>
      </label>
      {isError && (
        <p role="alert" className={styles.error}>
          บันทึกเป้าหมายไม่สำเร็จ ลองใหม่อีกครั้ง
        </p>
      )}
    </section>
  )
}
