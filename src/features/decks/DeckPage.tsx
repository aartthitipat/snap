import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { firstIssue } from '../auth/authSchemas'
import styles from './DeckPage.module.css'
import type { Card } from './decksApi'
import { cardSchema, deckDetailsSchema } from './deckSchemas'
import { describeSaveError } from '../../lib/dbErrors'
import { copyDeck, removeMember } from '../friends/friendsApi'
import { useAuth } from '../auth/authContext'
import { deckKeys, useDeck, useDeckMutations, useDeckRole } from './useDecks'

function CardRow({
  card,
  index,
  canEdit,
  deckId,
}: {
  card: Card
  index: number
  canEdit: boolean
  deckId: string
}) {
  const { updateCard, deleteCard } = useDeckMutations(deckId)
  const [isEditing, setIsEditing] = useState(false)
  const [error, setError] = useState('')

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = cardSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)))
    if (!parsed.success) return setError(firstIssue(parsed.error))
    try {
      await updateCard.mutateAsync({ cardId: card.id, card: parsed.data })
      setIsEditing(false)
      setError('')
    } catch {
      setError('บันทึกการ์ดไม่สำเร็จ ลองใหม่อีกครั้ง')
    }
  }

  if (isEditing) {
    return (
      <li className={styles.cardRow}>
        <form className={styles.editForm} onSubmit={(event) => void save(event)} noValidate>
          <label className="field">
            ด้านหน้า
            <input className="input" name="front" defaultValue={card.front} maxLength={1000} />
          </label>
          <label className="field">
            ด้านหลัง
            <input className="input" name="back" defaultValue={card.back} maxLength={1000} />
          </label>
          <div className={styles.rowActions}>
            <button type="submit" className="button" data-variant="primary" disabled={updateCard.isPending}>
              บันทึก
            </button>
            <button type="button" className="button" onClick={() => setIsEditing(false)}>
              ยกเลิก
            </button>
          </div>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
        </form>
      </li>
    )
  }

  return (
    <li className={styles.cardRow}>
      <span className={styles.number} aria-hidden="true">
        {index + 1}
      </span>
      <div className={styles.cardText}>
        <p className={styles.front}>{card.front}</p>
        <p className={styles.back}>{card.back}</p>
      </div>
      {canEdit && (
        <div className={styles.rowActions}>
          <button
            type="button"
            className="button"
            onClick={() => setIsEditing(true)}
            aria-label={`แก้ไขการ์ด ${card.front}`}
          >
            แก้ไข
          </button>
          <button
            type="button"
            className="button"
            aria-label={`ลบการ์ด ${card.front}`}
            disabled={deleteCard.isPending}
            onClick={() => {
              if (window.confirm(`ลบการ์ด “${card.front}” ใช่ไหม?`)) deleteCard.mutate(card.id)
            }}
          >
            ลบ
          </button>
        </div>
      )}
    </li>
  )
}

export function DeckPage() {
  const { deckId = '' } = useParams()
  const navigate = useNavigate()
  const { data: deck, isLoading, isError } = useDeck(deckId)
  const { data: role } = useDeckRole(deckId)
  const mutations = useDeckMutations(deckId)
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [isCopying, setIsCopying] = useState(false)
  const [isEditingDetails, setIsEditingDetails] = useState(false)
  const [message, setMessage] = useState('')

  if (isLoading)
    return (
      <p className="container" role="status">
        กำลังโหลดชุดการ์ด…
      </p>
    )
  if (isError || !deck) {
    return (
      <section className="container card">
        <h1>เปิดชุดการ์ดนี้ไม่ได้</h1>
        <p>ชุดนี้อาจถูกลบ หรือคุณไม่มีสิทธิ์เข้าถึง</p>
        <Link to="/library">กลับไปคลังการ์ด</Link>
      </section>
    )
  }

  const isOwner = role === 'owner'
  const canEdit = role === 'owner' || role === 'editor'

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = deckDetailsSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)))
    if (!parsed.success) return setMessage(firstIssue(parsed.error))
    try {
      await mutations.updateDetails.mutateAsync(parsed.data)
      setIsEditingDetails(false)
      setMessage('')
    } catch {
      setMessage('บันทึกชื่อชุดไม่สำเร็จ ลองใหม่อีกครั้ง')
    }
  }

  async function addCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const parsed = cardSchema.safeParse(Object.fromEntries(new FormData(form)))
    if (!parsed.success) return setMessage(firstIssue(parsed.error))
    const nextPosition = (deck?.cards.at(-1)?.position ?? -1) + 1
    try {
      await mutations.addCard.mutateAsync({ card: parsed.data, position: nextPosition })
      form.reset()
      setMessage('')
    } catch (error) {
      setMessage(describeSaveError(error, 'เพิ่มการ์ดไม่สำเร็จ ลองใหม่อีกครั้ง'))
    }
  }

  async function makeCopy() {
    setIsCopying(true)
    try {
      const newId = await copyDeck(deckId)
      await queryClient.invalidateQueries({ queryKey: deckKeys.all })
      navigate(`/decks/${newId}`)
    } catch (error) {
      setMessage(describeSaveError(error, 'คัดลอกไม่สำเร็จ ลองใหม่อีกครั้ง'))
    } finally {
      setIsCopying(false)
    }
  }

  async function leaveDeck() {
    if (!deck || !user || !window.confirm(`ออกจากชุด “${deck.title}”? ถ้าจะกลับมาต้องขอลิงก์ใหม่`)) return
    try {
      await removeMember(deck.id, user.id)
      await queryClient.invalidateQueries({ queryKey: deckKeys.all })
      navigate('/library', { replace: true })
    } catch {
      setMessage('ออกจากชุดไม่สำเร็จ ลองใหม่อีกครั้ง')
    }
  }

  async function removeDeck() {
    if (
      !deck ||
      !window.confirm(`ลบชุด “${deck.title}” และการ์ดทั้งหมด ${deck.cards.length} ใบ ใช่ไหม? ลบแล้วกู้คืนไม่ได้`)
    )
      return
    try {
      await mutations.deleteDeck.mutateAsync(deck.id)
      navigate('/library', { replace: true })
    } catch {
      setMessage('ลบชุดไม่สำเร็จ ลองใหม่อีกครั้ง')
    }
  }

  return (
    <section className={`container ${styles.page}`} aria-labelledby="deck-title">
      <div className={styles.head}>
        {isEditingDetails ? (
          <form className={styles.detailsForm} onSubmit={(event) => void saveDetails(event)} noValidate>
            <label className="field">
              ชื่อชุดการ์ด
              <input className="input" name="title" defaultValue={deck.title} maxLength={120} />
            </label>
            <label className="field">
              วิชา
              <input className="input" name="subject" defaultValue={deck.subject ?? ''} maxLength={40} />
            </label>
            <div className={styles.rowActions}>
              <button type="submit" className="button" data-variant="primary">
                บันทึก
              </button>
              <button type="button" className="button" onClick={() => setIsEditingDetails(false)}>
                ยกเลิก
              </button>
            </div>
          </form>
        ) : (
          <div>
            <p className={styles.meta}>
              {deck.subject || 'ทั่วไป'} · {deck.cards.length} ใบ
            </p>
            <h1 id="deck-title">{deck.title}</h1>
          </div>
        )}
        <div className={styles.headActions}>
          <Link className="button" data-variant="primary" to={`/study/${deck.id}`}>
            ทบทวน
          </Link>
          <Link className="button" to={`/quiz/${deck.id}`}>
            แบบทดสอบ
          </Link>
          {isOwner && (
            <Link className="button" to={`/decks/${deck.id}/share`}>
              แชร์
            </Link>
          )}
          {(role === 'copier' || role === 'editor') && (
            <button type="button" className="button" disabled={isCopying} onClick={() => void makeCopy()}>
              คัดลอกเป็นชุดของฉัน
            </button>
          )}
          {role && !isOwner && (
            <button type="button" className="button" onClick={() => void leaveDeck()}>
              ออกจากชุดนี้
            </button>
          )}
          {isOwner && !isEditingDetails && (
            <button type="button" className="button" onClick={() => setIsEditingDetails(true)}>
              แก้ชื่อ
            </button>
          )}
        </div>
      </div>

      {message && (
        <p role="alert" className={styles.error}>
          {message}
        </p>
      )}

      <ol className={styles.cards}>
        {deck.cards.map((card, index) => (
          <CardRow key={card.id} card={card} index={index} canEdit={canEdit} deckId={deck.id} />
        ))}
      </ol>

      {canEdit && (
        <form className={`card ${styles.addForm}`} onSubmit={(event) => void addCard(event)} noValidate>
          <h2>เพิ่มการ์ด</h2>
          <div className={styles.addFields}>
            <label className="field">
              ด้านหน้า
              <input className="input" name="front" maxLength={1000} />
            </label>
            <label className="field">
              ด้านหลัง
              <input className="input" name="back" maxLength={1000} />
            </label>
          </div>
          <button
            type="submit"
            className="button"
            data-variant="primary"
            disabled={mutations.addCard.isPending}
          >
            + เพิ่มการ์ด
          </button>
        </form>
      )}

      {isOwner && (
        <div className={styles.danger}>
          <button
            type="button"
            className="button"
            onClick={() => void removeDeck()}
            disabled={mutations.deleteDeck.isPending}
          >
            ลบชุดการ์ดนี้
          </button>
        </div>
      )}
    </section>
  )
}
