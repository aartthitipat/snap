import { Link, useParams } from 'react-router'
import { NotFoundPage } from '../../app/NotFoundPage'
import { Icon } from '../../components/Icon'
import { FormSkeleton } from '../../components/Skeleton'
import { AdminAnnouncement } from './AdminAnnouncement'
import { AdminLinks } from './AdminLinks'
import { AdminLog } from './AdminLog'
import { AdminOverview } from './AdminOverview'
import styles from './AdminPage.module.css'
import { AdminUsers } from './AdminUsers'
import { useIsAdmin } from './useIsAdmin'

const sections = [
  { path: '', label: 'แดชบอร์ด', Section: AdminOverview },
  { path: 'users', label: 'ผู้ใช้', Section: AdminUsers },
  { path: 'links', label: 'ลิงก์แชร์', Section: AdminLinks },
  { path: 'announcement', label: 'ประกาศ', Section: AdminAnnouncement },
  { path: 'log', label: 'บันทึก', Section: AdminLog },
]

export function AdminPage() {
  const { tab = '' } = useParams()
  const { data: isAdmin, isLoading } = useIsAdmin()
  const current = sections.find((section) => section.path === tab)

  if (isLoading) {
    return (
      <div className="container">
        <FormSkeleton sections={2} />
      </div>
    )
  }
  if (!isAdmin || !current) return <NotFoundPage />

  return (
    <section className={`container ${styles.page}`} aria-labelledby="admin-title">
      <div className={styles.head}>
        <span className={styles.crest} aria-hidden="true">
          <Icon name="shield" size={26} />
        </span>
        <div>
          <h1 id="admin-title">แอดมิน</h1>
          <p className={styles.muted}>ภาพรวมและเครื่องมือดูแล SnapCard ทั้งเว็บ</p>
        </div>
      </div>
      <nav aria-label="เมนูแอดมิน" className={styles.tabs}>
        {sections.map((section) => (
          <Link
            key={section.path}
            to={section.path ? `/admin/${section.path}` : '/admin'}
            aria-current={section === current ? 'page' : undefined}
          >
            {section.label}
          </Link>
        ))}
      </nav>
      <current.Section />
    </section>
  )
}
