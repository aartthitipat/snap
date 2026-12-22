import type { IconName } from '../components/Icon'

export type NavItem = {
  to: string
  label: string
  shortLabel: string
  icon: IconName
}

export const navItems: NavItem[] = [
  { to: '/dashboard', label: 'แดชบอร์ด', shortLabel: 'หน้าหลัก', icon: 'home' },
  { to: '/scan', label: 'สร้างจากรูป', shortLabel: 'สร้าง', icon: 'upload' },
  { to: '/study', label: 'ทบทวน', shortLabel: 'ทบทวน', icon: 'cards' },
  { to: '/quiz', label: 'แบบทดสอบ', shortLabel: 'ทดสอบ', icon: 'quiz' },
  { to: '/friends', label: 'เพื่อน', shortLabel: 'เพื่อน', icon: 'people' },
  { to: '/library', label: 'คลังการ์ด', shortLabel: 'คลัง', icon: 'library' },
]
