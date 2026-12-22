import { NavLink, Outlet, useLocation, useNavigation } from 'react-router'
import { Credit } from '../components/Credit'
import { Icon } from '../components/Icon'
import { Logo } from '../components/Logo'
import { openTutorial } from '../features/onboarding/onboardingStore'
import { TutorialDialog } from '../features/onboarding/TutorialDialog'
import { AccountMenu } from '../features/auth/AccountMenu'
import { isSupabaseConfigured } from '../lib/supabase'
import { usePreferences } from '../lib/preferences'
import { navItems } from './navItems'
import styles from './Layout.module.css'

export function Layout() {
  const { theme, textSize, toggleTheme, toggleTextSize } = usePreferences()
  const isDark = theme === 'dark'
  const isLargeText = textSize === 'large'
  const { pathname } = useLocation()
  const navigation = useNavigation()

  return (
    <>
      {navigation.state !== 'idle' && <div className={styles.routeProgress} aria-hidden="true" />}
      <a className={styles.skipLink} href="#main">
        ข้ามไปที่เนื้อหา
      </a>
      <header className={styles.header}>
        <div className={`container ${styles.headerInner}`}>
          <Logo />
          <nav aria-label="เมนูหลัก" className={styles.nav}>
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={styles.navLink}>
                <Icon name={item.icon} size={22} />
                <span className={styles.longLabel}>{item.label}</span>
                <span className={styles.shortLabel}>{item.shortLabel}</span>
              </NavLink>
            ))}
          </nav>
          <div className={styles.tools}>
            <button
              type="button"
              className={styles.iconButton}
              aria-pressed={isLargeText}
              aria-label="ขยายตัวอักษร"
              onClick={toggleTextSize}
            >
              <span className={styles.textSizeGlyph}>Aa</span>
            </button>
            <button
              type="button"
              className={styles.iconButton}
              aria-pressed={isDark}
              aria-label="โหมดมืด"
              onClick={toggleTheme}
            >
              <Icon name={isDark ? 'sun' : 'moon'} />
            </button>
            <button
              type="button"
              className={`${styles.iconButton} ${styles.help}`}
              aria-label="ดูวิธีใช้"
              onClick={openTutorial}
            >
              <Icon name="help" />
            </button>
            <AccountMenu />
          </div>
        </div>
      </header>
      {!isSupabaseConfigured && (
        <p role="status" className={`container ${styles.notice}`}>
          ยังไม่ได้ตั้งค่า Supabase ใส่ค่าใน <code>.env.local</code> ตาม README ก่อนใช้ login
        </p>
      )}
      <main id="main" className={styles.main}>
        <div key={pathname} className="page-enter">
          <Outlet />
        </div>
      </main>
      <Credit />
      <TutorialDialog />
    </>
  )
}
