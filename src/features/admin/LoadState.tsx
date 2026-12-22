import { ListSkeleton } from '../../components/Skeleton'
import styles from './AdminPage.module.css'

export function LoadState({ isError, onRetry }: { isError: boolean; onRetry: () => void }) {
  if (!isError) return <ListSkeleton rows={5} />
  return (
    <p role="alert" className={styles.error}>
      โหลดข้อมูลไม่สำเร็จ{' '}
      <button type="button" className="button" onClick={onRetry}>
        ลองใหม่
      </button>
    </p>
  )
}
