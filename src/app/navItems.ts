export type NavItem = {
  to: string
  label: string
}

export const navItems: NavItem[] = [
  { to: '/scan', label: 'สร้างจากรูป' },
  { to: '/study', label: 'ทบทวน' },
  { to: '/quiz', label: 'แบบทดสอบ' },
  { to: '/friends', label: 'เพื่อน' },
  { to: '/library', label: 'คลังการ์ด' },
]
