import styles from './Credit.module.css'

export function Credit({ tone = 'default' }: { tone?: 'default' | 'compact' }) {
  return (
    <footer className={styles.credit} data-tone={tone}>
      <span className={styles.dot} aria-hidden="true" />
      develop : <span className={styles.name}>Thitipat Dangchob</span>
    </footer>
  )
}
