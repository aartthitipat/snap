import { useState } from 'react'
import { Link } from 'react-router'
import { formatDay } from '../dashboard/dashboardMath'
import type { AdminDay, AdminOverviewData } from './adminApi'
import styles from './AdminPage.module.css'
import {
  describeChange,
  formatBytes,
  formatShare,
  FREE_DATABASE_BYTES,
  FREE_MONTHLY_USERS,
  usageShare,
} from './adminText'
import { LoadState } from './LoadState'
import { useAdminOverview } from './useAdmin'

type Metric = 'reviews' | 'active' | 'signups'

const metrics: { value: Metric; label: string; unit: string }[] = [
  { value: 'reviews', label: 'ทบทวน', unit: 'ครั้ง' },
  { value: 'active', label: 'คนที่ใช้งาน', unit: 'คน' },
  { value: 'signups', label: 'สมัครใหม่', unit: 'คน' },
]

const number = (value: number) => value.toLocaleString('th-TH')
const shortDay = (day: string) => formatDay(day, { day: 'numeric', month: 'short' })

function DailyChart({ days }: { days: AdminDay[] }) {
  const [metric, setMetric] = useState<Metric>('reviews')
  const [activeDay, setActiveDay] = useState<string | null>(null)
  const { label, unit } = metrics.find((item) => item.value === metric) ?? metrics[0]!
  const highest = Math.max(...days.map((item) => item[metric]))
  const total = days.reduce((sum, item) => sum + item[metric], 0)
  const active = days.find((item) => item.day === activeDay)
  const filled = days.filter((item) => item[metric] > 0)

  return (
    <section className={`card ${styles.chart}`} aria-labelledby="daily-title">
      <div className={styles.cardHead}>
        <h2 id="daily-title">30 วันที่ผ่านมา</h2>
        <div className={styles.segments} role="group" aria-label="เลือกข้อมูลที่จะดู">
          {metrics.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={item.value === metric}
              onClick={() => setMetric(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <p className={styles.readout}>
        {active ? (
          <>
            {shortDay(active.day)} · <strong>{`${number(active[metric])} ${unit}`}</strong>
          </>
        ) : metric === 'active' ? (
          <>
            มากที่สุดในหนึ่งวัน <strong>{`${number(highest)} ${unit}`}</strong>
          </>
        ) : (
          <>
            {label}รวม <strong>{`${number(total)} ${unit}`}</strong>
          </>
        )}
      </p>
      <div className={styles.plot} aria-hidden="true" onPointerLeave={() => setActiveDay(null)}>
        <span className={styles.ceiling}>{highest > 0 ? number(highest) : ''}</span>
        <div className={styles.columns}>
          {days.map((item) => (
            <span
              key={item.day}
              data-active={item.day === activeDay}
              onPointerEnter={() => setActiveDay(item.day)}
            >
              <i style={{ height: `${highest > 0 ? (item[metric] / highest) * 100 : 0}%` }} />
            </span>
          ))}
        </div>
        <div className={styles.axis}>
          <span>{shortDay(days[0]?.day ?? '')}</span>
          <span>{shortDay(days[Math.floor(days.length / 2)]?.day ?? '')}</span>
          <span>วันนี้</span>
        </div>
      </div>
      {filled.length === 0 ? (
        <p className={styles.muted}>ยังไม่มีข้อมูล{label}ในช่วงนี้</p>
      ) : (
        <details className={styles.table}>
          <summary>ดูเป็นตาราง</summary>
          <table>
            <thead>
              <tr>
                <th scope="col">วัน</th>
                <th scope="col">
                  {label} ({unit})
                </th>
              </tr>
            </thead>
            <tbody>
              {filled.toReversed().map((item) => (
                <tr key={item.day}>
                  <td>{shortDay(item.day)}</td>
                  <td>{number(item[metric])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  )
}

function Quota({
  label,
  used,
  limit,
  format,
}: {
  label: string
  used: number
  limit: number
  format: (value: number) => string
}) {
  const { share, level } = usageShare(used, limit)
  return (
    <div className={styles.quota} data-level={level}>
      <p>
        <strong>{label}</strong>
        <span>{formatShare(share)}</span>
      </p>
      <div className={styles.meter} aria-hidden="true">
        <i style={{ width: `${Math.max(share, 1)}%` }} />
      </div>
      <p className={styles.muted}>
        ใช้ {format(used)} จาก {format(limit)}
        {level !== 'ok' && ' · ใกล้เต็มแล้ว'}
      </p>
    </div>
  )
}

function Content({ data }: { data: AdminOverviewData }) {
  const tiles = [
    {
      label: 'ผู้ใช้ทั้งหมด',
      value: data.users,
      note: `ใหม่ใน 7 วัน ${number(data.users_new_week)} คน`,
    },
    { label: 'ใช้งานใน 7 วัน', value: data.active_week, note: 'ทบทวนหรือทำแบบทดสอบ' },
    {
      label: 'ทบทวนใน 7 วัน',
      value: data.reviews_week,
      note: describeChange(data.reviews_week, data.reviews_previous_week),
    },
    { label: 'ชุดการ์ด', value: data.decks, note: `รวม ${number(data.cards)} ใบ` },
  ]

  return (
    <div className={styles.overview}>
      <ul className={styles.tiles} aria-label="สรุป">
        {tiles.map((tile, index) => (
          <li key={tile.label} className="card stagger" style={{ '--i': index } as React.CSSProperties}>
            <span>{tile.label}</span>
            <strong>{number(tile.value)}</strong>
            <span className={styles.muted}>{tile.note}</span>
          </li>
        ))}
      </ul>
      <DailyChart days={data.days} />
      <div className={styles.side}>
        <section className="card" aria-labelledby="quota-title">
          <h2 id="quota-title">โควตาฟรีของ Supabase</h2>
          <Quota
            label="ฐานข้อมูล"
            used={data.database_bytes}
            limit={FREE_DATABASE_BYTES}
            format={formatBytes}
          />
          <Quota
            label="ผู้ใช้ต่อเดือน"
            used={data.active_month}
            limit={FREE_MONTHLY_USERS}
            format={(value) => `${number(value)} คน`}
          />
        </section>
        <section className="card" aria-labelledby="care-title">
          <h2 id="care-title">ต้องดูแล</h2>
          <ul className={styles.care}>
            <li>
              <Link to="/admin/links">ลิงก์แชร์ที่เปิดอยู่</Link>
              <strong>{number(data.open_links)}</strong>
            </li>
            <li>
              <Link to="/admin/users?suspended=1">บัญชีที่ถูกระงับ</Link>
              <strong>{number(data.suspended)}</strong>
            </li>
          </ul>
        </section>
      </div>
    </div>
  )
}

export function AdminOverview() {
  const { data, isError, refetch } = useAdminOverview()
  return data ? <Content data={data} /> : <LoadState isError={isError} onRetry={() => void refetch()} />
}
