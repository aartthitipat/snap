import { useState } from 'react'
import { formatExpiry, roleText } from '../friends/inviteText'
import type { AdminLink } from './adminApi'
import styles from './AdminPage.module.css'
import { LoadState } from './LoadState'
import { Pager } from './Pager'
import { useAdminLinks, useAdminMutations } from './useAdmin'

export function AdminLinks() {
  const [page, setPage] = useState(0)
  const { data, isError, refetch } = useAdminLinks(page)
  const { revoke } = useAdminMutations()

  function close(link: AdminLink) {
    if (window.confirm(`ปิดลิงก์ของชุด “${link.deck_title}”? คนที่เข้าร่วมแล้วยังใช้ชุดนี้ได้`)) {
      revoke.mutate(link.id)
    }
  }

  return (
    <section className="card" aria-labelledby="links-title">
      <div className={styles.cardHead}>
        <h2 id="links-title">ลิงก์ที่เปิดอยู่{data && ` (${data.total.toLocaleString('th-TH')})`}</h2>
        <p className={styles.muted}>เรียงจากลิงก์ที่มีคนใช้มากที่สุด</p>
      </div>
      {revoke.isError && (
        <p role="alert" className={styles.error}>
          ปิดลิงก์ไม่สำเร็จ ลองใหม่อีกครั้ง
        </p>
      )}
      {data ? (
        <>
          {data.links.length === 0 && <p className={styles.muted}>ตอนนี้ไม่มีลิงก์แชร์ที่เปิดอยู่</p>}
          <ul className={styles.list}>
            {data.links.map((link) => (
              <li key={link.id} className={styles.row}>
                <div className={styles.rowText}>
                  <strong>{link.deck_title}</strong>
                  <p className={styles.muted}>
                    โดย {link.owner_name} · {roleText[link.role].label} ·{' '}
                    {link.friends_only ? 'เฉพาะเพื่อน' : 'ทุกคนที่มีลิงก์'}
                  </p>
                  <p className={styles.muted}>
                    ใช้แล้ว {link.use_count.toLocaleString('th-TH')}
                    {link.max_uses !== null && `/${link.max_uses}`} ครั้ง · {formatExpiry(link.expires_at)}
                  </p>
                </div>
                <button
                  type="button"
                  className={`button ${styles.quietDanger}`}
                  disabled={revoke.isPending}
                  onClick={() => close(link)}
                >
                  ปิดลิงก์<span className="visually-hidden"> {link.deck_title}</span>
                </button>
              </li>
            ))}
          </ul>
          <Pager page={page} total={data.total} onChange={setPage} />
        </>
      ) : (
        <LoadState isError={isError} onRetry={() => void refetch()} />
      )}
    </section>
  )
}
