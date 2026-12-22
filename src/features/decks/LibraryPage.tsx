import { Link } from 'react-router'
import { ShareSheet } from '../share/ShareSheet'
import type { DeckSummary } from './decksApi'
import styles from './LibraryPage.module.css'
import { useDeckList } from './useDecks'
import { DeckGridSkeleton } from '../../components/Skeleton'

const roleLabel: Record<DeckSummary['role'], string> = {
  owner: 'ของฉัน',
  viewer: 'ดูอย่างเดียว',
  copier: 'คัดลอกได้',
  editor: 'แก้ไขร่วมกันได้',
}

function DeckGrid({ decks }: { decks: DeckSummary[] }) {
  return (
    <ul className={styles.grid}>
      {decks.map((deck, index) => (
        <li
          key={deck.id}
          className={`card stagger ${styles.deck}`}
          style={{ '--i': index } as React.CSSProperties}
        >
          <div className={styles.cover} aria-hidden="true" data-deck-color={deck.color}>
            <span>{deck.subject || 'ทั่วไป'}</span>
          </div>
          <h3 className={styles.title}>
            <Link to={`/decks/${deck.id}`}>{deck.title}</Link>
          </h3>
          <p className={styles.meta}>
            {deck.cardCount} ใบ · <span className={styles.role}>{roleLabel[deck.role]}</span>
            {deck.ownerName && <> · จาก {deck.ownerName}</>}
          </p>
          {deck.description && <p className={styles.description}>{deck.description}</p>}
          <div className={styles.actions}>
            <Link className="button" data-variant="primary" to={`/study/${deck.id}`}>
              ทบทวน
            </Link>
            <Link className="button" to={`/quiz/${deck.id}`}>
              แบบทดสอบ
            </Link>
          </div>
          <div className={styles.secondary}>
            {deck.role === 'owner' && <ShareSheet deckId={deck.id} deckTitle={deck.title} />}
            <Link
              className={styles.settingsLink}
              to={`/decks/${deck.id}/settings`}
              aria-label={`ตั้งค่า ${deck.title}`}
            >
              ตั้งค่า
            </Link>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function LibraryPage() {
  const { data: decks, isLoading, isError, refetch } = useDeckList()
  const mine = decks?.filter((deck) => deck.role === 'owner') ?? []
  const shared = decks?.filter((deck) => deck.role !== 'owner') ?? []

  return (
    <section className="container" aria-labelledby="library-title">
      <div className={styles.head}>
        <div>
          <h1 id="library-title">คลังการ์ด</h1>
          <p className={styles.lead}>ชุดการ์ดของคุณและชุดที่คนอื่นแชร์มา</p>
        </div>
        <Link className="button" data-variant="primary" to="/scan">
          + สร้างชุดใหม่จากรูป
        </Link>
      </div>

      {isLoading && <DeckGridSkeleton />}
      {isError && (
        <p role="alert" className={styles.error}>
          โหลดคลังการ์ดไม่สำเร็จ{' '}
          <button type="button" className="button" onClick={() => void refetch()}>
            ลองใหม่
          </button>
        </p>
      )}

      {decks && decks.length === 0 && (
        <div className={`card ${styles.empty}`}>
          <p>ยังไม่มีชุดการ์ด เริ่มจากถ่ายรูปชีทหรือสไลด์ได้เลย</p>
          <Link className="button" data-variant="primary" to="/scan">
            สร้างชุดแรก
          </Link>
        </div>
      )}

      {mine.length > 0 && (
        <section aria-labelledby="mine-title" className={styles.section}>
          <h2 id="mine-title">ชุดของฉัน ({mine.length})</h2>
          <DeckGrid decks={mine} />
        </section>
      )}

      {shared.length > 0 && (
        <section aria-labelledby="shared-title" className={styles.section}>
          <h2 id="shared-title">แชร์มาให้ฉัน ({shared.length})</h2>
          <DeckGrid decks={shared} />
        </section>
      )}
    </section>
  )
}
