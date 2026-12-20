import styles from './Celebrate.module.css'

const PIECES = Array.from({ length: 18 }, (_, index) => ({
  x: ((index * 47) % 100) - 50,
  delay: (index % 6) * 60,
  turn: (index * 73) % 360,
  color: ['var(--color-accent)', 'var(--color-sun)', 'var(--color-good)', 'var(--deck-rose-ink)'][index % 4],
}))

export function Celebrate() {
  return (
    <div className={styles.burst} aria-hidden="true">
      {PIECES.map((piece, index) => (
        <span
          key={index}
          className={styles.piece}
          style={
            {
              '--x': `${piece.x * 6}px`,
              '--delay': `${piece.delay}ms`,
              '--turn': `${piece.turn}deg`,
              '--color': piece.color,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}
