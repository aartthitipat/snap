import styles from './AdminPage.module.css'
import { describeAction } from './adminText'
import { LoadState } from './LoadState'
import { useAdminActions } from './useAdmin'

export function AdminLog() {
  const { data, isError, refetch } = useAdminActions()
  return (
    <section className="card" aria-labelledby="log-title">
      <div className={styles.cardHead}>
        <h2 id="log-title">สิ่งที่แอดมินทำล่าสุด</h2>
        <p className={styles.muted}>50 รายการล่าสุด แก้หรือลบจากหน้าเว็บไม่ได้</p>
      </div>
      {data ? (
        <>
          {data.length === 0 && <p className={styles.muted}>ยังไม่มีรายการ</p>}
          <ol className={styles.list}>
            {data.map((item) => (
              <li key={item.id} className={styles.row}>
                <div className={styles.rowText}>
                  <strong>{describeAction(item)}</strong>
                  <p className={styles.muted}>
                    โดย {item.admin_name ?? 'บัญชีที่ลบไปแล้ว'} ·{' '}
                    <time dateTime={item.created_at}>
                      {new Date(item.created_at).toLocaleString('th-TH', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </time>
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <LoadState isError={isError} onRetry={() => void refetch()} />
      )}
    </section>
  )
}
