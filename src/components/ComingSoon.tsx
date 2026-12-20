import styles from './ComingSoon.module.css'

type ComingSoonProps = {
  title: string
  description: string
  phase: number
  plannedItems: string[]
}

export function ComingSoon({ title, description, phase, plannedItems }: ComingSoonProps) {
  return (
    <section className="container" aria-labelledby="page-title">
      <div className={styles.head}>
        <h1 id="page-title">{title}</h1>
        <p className={styles.lead}>{description}</p>
      </div>
      <div className={`card ${styles.body}`}>
        <span className={styles.badge}>จะทำในเฟส {phase}</span>
        <ul className={styles.list}>
          {plannedItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
