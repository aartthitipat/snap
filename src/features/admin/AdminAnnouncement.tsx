import { useState, type FormEvent } from 'react'
import { AnnouncementMessage } from '../announcements/AnnouncementBanner'
import { useAnnouncement } from '../announcements/useAnnouncement'
import { formatExpiry } from '../friends/inviteText'
import type { AnnouncementTone } from './adminApi'
import styles from './AdminPage.module.css'
import { useAdminMutations } from './useAdmin'

const MAX_MESSAGE = 300

const tones: { value: AnnouncementTone; label: string }[] = [
  { value: 'info', label: 'ข่าวทั่วไป' },
  { value: 'warning', label: 'สำคัญ' },
]

const durations = [
  { hours: 24, label: '1 วัน' },
  { hours: 72, label: '3 วัน' },
  { hours: 168, label: '7 วัน' },
  { hours: 720, label: '30 วัน' },
]

export function AdminAnnouncement() {
  const { data: live } = useAnnouncement()
  const mutations = useAdminMutations()
  const [message, setMessage] = useState('')
  const [tone, setTone] = useState<AnnouncementTone>('info')
  const [hours, setHours] = useState(72)
  const trimmed = message.trim()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!trimmed) return
    mutations.announce.mutate({ message: trimmed, tone, hours }, { onSuccess: () => setMessage('') })
  }

  return (
    <div className={styles.split}>
      <form className={`card ${styles.form}`} aria-labelledby="new-title" onSubmit={submit}>
        <h2 id="new-title">เขียนประกาศ</h2>
        <label className="field">
          ข้อความ
          <textarea
            className={`input ${styles.textarea}`}
            value={message}
            maxLength={MAX_MESSAGE}
            rows={4}
            required
            placeholder="เช่น คืนนี้ปิดปรับปรุง 22:00–23:00 น."
            onChange={(event) => setMessage(event.target.value)}
          />
        </label>
        <p className={styles.muted}>
          {message.length}/{MAX_MESSAGE} ตัวอักษร
        </p>
        <fieldset className={styles.choices}>
          <legend>ความสำคัญ</legend>
          {tones.map((item) => (
            <label key={item.value} data-checked={tone === item.value}>
              <input
                type="radio"
                name="tone"
                checked={tone === item.value}
                onChange={() => setTone(item.value)}
              />
              {item.label}
            </label>
          ))}
        </fieldset>
        <label className="field">
          แสดงนาน
          <select className="input" value={hours} onChange={(event) => setHours(Number(event.target.value))}>
            {durations.map((item) => (
              <option key={item.hours} value={item.hours}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="button"
          data-variant="primary"
          disabled={!trimmed || mutations.announce.isPending}
        >
          {mutations.announce.isPending ? 'กำลังประกาศ…' : live ? 'ประกาศแทนอันเดิม' : 'ประกาศให้ทุกคนเห็น'}
        </button>
        {mutations.announce.isError && (
          <p role="alert" className={styles.error}>
            ประกาศไม่สำเร็จ ลองใหม่อีกครั้ง
          </p>
        )}
      </form>
      <div className={styles.side}>
        <section className="card" aria-labelledby="preview-title">
          <h2 id="preview-title">ตัวอย่าง</h2>
          <AnnouncementMessage message={trimmed || 'ข้อความจะแสดงแบบนี้ด้านบนของทุกหน้า'} tone={tone} />
        </section>
        <section className="card" aria-labelledby="live-title">
          <h2 id="live-title">กำลังแสดงอยู่</h2>
          {live ? (
            <>
              <AnnouncementMessage message={live.message} tone={live.tone} />
              <p className={styles.muted}>{formatExpiry(live.ends_at)}</p>
              <button
                type="button"
                className="button"
                disabled={mutations.end.isPending}
                onClick={() => mutations.end.mutate()}
              >
                หยุดประกาศ
              </button>
            </>
          ) : (
            <p className={styles.muted}>ตอนนี้ไม่มีประกาศ</p>
          )}
          {mutations.end.isError && (
            <p role="alert" className={styles.error}>
              หยุดประกาศไม่สำเร็จ ลองใหม่อีกครั้ง
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
