import { PAGE_SIZE } from './adminApi'
import styles from './AdminPage.module.css'

export function Pager({
  page,
  total,
  onChange,
}: {
  page: number
  total: number
  onChange: (page: number) => void
}) {
  const lastPage = Math.max(Math.ceil(total / PAGE_SIZE) - 1, 0)
  if (lastPage === 0) return null
  return (
    <nav aria-label="เปลี่ยนหน้า" className={styles.pager}>
      <button type="button" className="button" disabled={page === 0} onClick={() => onChange(page - 1)}>
        ก่อนหน้า
      </button>
      <span className={styles.muted}>
        หน้า {page + 1} จาก {lastPage + 1}
      </span>
      <button type="button" className="button" disabled={page >= lastPage} onClick={() => onChange(page + 1)}>
        ถัดไป
      </button>
    </nav>
  )
}
