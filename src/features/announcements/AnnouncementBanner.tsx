import { useState } from 'react'
import { Icon } from '../../components/Icon'
import styles from './AnnouncementBanner.module.css'
import { useAnnouncement, type Announcement } from './useAnnouncement'

const STORAGE_KEY = 'snapcard:announcement-closed'

function readClosed() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function saveClosed(id: string) {
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    return
  }
}

export function AnnouncementMessage({
  message,
  tone,
  onClose,
}: Pick<Announcement, 'message' | 'tone'> & { onClose?: () => void }) {
  return (
    <div className={styles.banner} data-tone={tone}>
      <Icon name="megaphone" size={22} />
      <p>{message}</p>
      {onClose && (
        <button type="button" aria-label="ปิดประกาศ" onClick={onClose}>
          ×
        </button>
      )}
    </div>
  )
}

export function AnnouncementBanner() {
  const { data } = useAnnouncement()
  const [closedId, setClosedId] = useState(readClosed)

  if (!data || data.id === closedId) return null

  function close(id: string) {
    saveClosed(id)
    setClosedId(id)
  }

  return (
    <aside className={`container ${styles.wrap}`} aria-label="ประกาศ">
      <AnnouncementMessage message={data.message} tone={data.tone} onClose={() => close(data.id)} />
    </aside>
  )
}
