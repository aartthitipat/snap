import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useIsAdmin } from '../admin/useIsAdmin'
import { openTutorial } from '../onboarding/onboardingStore'
import { signOut } from './authActions'
import { useAuth } from './authContext'
import styles from './AccountMenu.module.css'
import { useProfile } from './useProfile'

export function AccountMenu() {
  const { user } = useAuth()
  const { data: profile } = useProfile()
  const { data: isAdmin } = useIsAdmin()
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!isOpen) return
    function closeOnOutsideClick(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setIsOpen(false)
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isOpen])

  if (!isSupabaseConfigured || !user) {
    return (
      <Link to="/login" className={styles.avatar} aria-label="เข้าสู่ระบบ">
        ?
      </Link>
    )
  }

  const name = profile?.display_name ?? user.email ?? 'ผู้ใช้'
  const initial = Array.from(name)[0]?.toUpperCase() ?? '?'

  async function handleSignOut() {
    setIsOpen(false)
    try {
      await signOut()
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return (
    <div ref={wrapperRef} className={styles.wrapper}>
      <button
        type="button"
        className={styles.avatar}
        aria-label={`บัญชีของ ${name}`}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((current) => !current)}
      >
        {initial}
      </button>
      {isOpen && (
        <div id={panelId} className={styles.panel}>
          <p className={styles.name}>{name}</p>
          <p className={styles.email}>{user.email}</p>
          {profile && (
            <p className={styles.code}>
              รหัสเพื่อน <strong>{profile.friend_code}</strong>
            </p>
          )}
          {isAdmin && (
            <Link to="/admin" className={styles.menuLink} onClick={() => setIsOpen(false)}>
              หน้าแอดมิน
            </Link>
          )}
          <Link to="/account" className={styles.menuLink} onClick={() => setIsOpen(false)}>
            บัญชีและข้อมูลส่วนตัว
          </Link>
          <button
            type="button"
            className={styles.menuLink}
            onClick={() => {
              setIsOpen(false)
              openTutorial()
            }}
          >
            ดูวิธีใช้
          </button>
          <button type="button" className="button" onClick={() => void handleSignOut()}>
            ออกจากระบบ
          </button>
        </div>
      )}
    </div>
  )
}
