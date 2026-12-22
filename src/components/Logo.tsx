import { Link } from 'react-router'
import styles from './Logo.module.css'

type LogoProps = {
  inverted?: boolean
}

export function LogoMark({ outline = 'currentColor', size = 34 }: { outline?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
      <rect x="3" y="7" width="22" height="22" rx="5" fill="#FFE2A8" stroke={outline} strokeWidth="2" />
      <rect x="9" y="3" width="22" height="22" rx="5" fill="#3346D3" stroke={outline} strokeWidth="2" />
      <path d="M15 14h10M15 19h6" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function Logo({ inverted = false }: LogoProps) {
  const outline = inverted ? '#ffffff' : 'currentColor'
  return (
    <Link to="/" className={styles.logo} data-inverted={inverted}>
      <LogoMark outline={outline} />
      <span className={styles.word}>SnapCard</span>
    </Link>
  )
}
