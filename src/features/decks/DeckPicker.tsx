import { Link } from 'react-router'
import { useDueCounts } from '../study/useStudy'
import { DEFAULT_DECK_PREFERENCES, useAllDeckPreferences } from './deckPreferences'
import styles from './DeckPicker.module.css'
import { useDeckList } from './useDecks'
import { ListSkeleton } from '../../components/Skeleton'

type DeckPickerProps = {
  hrefFor: (deckId: string) => string
  actionLabel: string
  showDue?: boolean
}

export function DeckPicker({ hrefFor, actionLabel, showDue = false }: DeckPickerProps) {
  const { data: decks, isLoading } = useDeckList()
  const { data: dueCounts } = useDueCounts()
  const { data: preferences } = useAllDeckPreferences()

  if (isLoading) return <ListSkeleton rows={3} label="กำลังโหลดชุดการ์ด…" />
  if (!decks || decks.length === 0) {
    return (
      <div className={`card ${styles.empty}`}>
        <p>ยังไม่มีชุดการ์ด สร้างชุดแรกจากรูปก่อนนะ</p>
        <Link className="button" data-variant="primary" to="/scan">
          สร้างชุดการ์ด
        </Link>
      </div>
    )
  }

  return (
    <ul className={styles.list}>
      {decks.map((deck, index) => {
        const due = dueCounts?.get(deck.id)
        const newLimit = (preferences?.get(deck.id) ?? DEFAULT_DECK_PREFERENCES).newPerSession
        const dueTotal = (due?.due_count ?? 0) + Math.min(due?.new_count ?? deck.cardCount, newLimit)
        return (
          <li
            key={deck.id}
            className={`stagger ${styles.item}`}
            style={{ '--i': index } as React.CSSProperties}
          >
            <div className={styles.text}>
              <span className={styles.title}>{deck.title}</span>
              <span className={styles.meta}>
                {deck.subject || 'ทั่วไป'} · {deck.cardCount} ใบ
                {showDue && due && ` · ถึงรอบ ${due.due_count} · ใหม่ ${due.new_count}`}
              </span>
            </div>
            {showDue && dueTotal > 0 && <span className={styles.badge}>{dueTotal}</span>}
            <Link
              className="button"
              data-variant={showDue && dueTotal > 0 ? 'primary' : undefined}
              to={hrefFor(deck.id)}
            >
              {actionLabel}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
