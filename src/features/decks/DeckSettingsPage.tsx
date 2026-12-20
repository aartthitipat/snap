import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { describeSaveError } from '../../lib/dbErrors'
import { firstIssue } from '../auth/authSchemas'
import { useAuth } from '../auth/authContext'
import { removeMember } from '../friends/friendsApi'
import { ShareSheet } from '../share/ShareSheet'
import { DECK_COLORS, deckColorLabel, type DeckColor } from './deckColors'
import {
  deckPreferencesSchema,
  useDeckPreferences,
  useSaveDeckPreferences,
  type DeckPreferences,
} from './deckPreferences'
import { DECK_DESCRIPTION_MAX, deckSettingsSchema } from './deckSchemas'
import styles from './DeckSettingsPage.module.css'
import { deckKeys, useDeck, useDeckMutations, useDeckRole } from './useDecks'
import type { Deck } from './decksApi'
import { FormSkeleton } from '../../components/Skeleton'

type Notice = { kind: 'ok' | 'error'; text: string } | null

function NoticeLine({ notice }: { notice: Notice }) {
  if (!notice) return null
  return (
    <p role={notice.kind === 'error' ? 'alert' : 'status'} className={styles[notice.kind]}>
      {notice.text}
    </p>
  )
}

function DetailsSection({ deck, canEdit }: { deck: Deck; canEdit: boolean }) {
  const mutations = useDeckMutations(deck.id)
  const [color, setColor] = useState<DeckColor>(deck.color)
  const [descriptionLength, setDescriptionLength] = useState(deck.description?.length ?? 0)
  const [notice, setNotice] = useState<Notice>(null)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    const parsed = deckSettingsSchema.safeParse({ ...data, color })
    if (!parsed.success) return setNotice({ kind: 'error', text: firstIssue(parsed.error) })
    try {
      await mutations.updateDetails.mutateAsync(parsed.data)
      setNotice({ kind: 'ok', text: 'บันทึกข้อมูลชุดแล้ว' })
    } catch (error) {
      setNotice({ kind: 'error', text: describeSaveError(error, 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง') })
    }
  }

  return (
    <section className="card" aria-labelledby="details-title">
      <h2 id="details-title">ข้อมูลชุดการ์ด</h2>
      {!canEdit && <p className={styles.muted}>เฉพาะเจ้าของชุดเท่านั้นที่แก้ส่วนนี้ได้</p>}
      <form className={styles.form} onSubmit={(event) => void save(event)} noValidate>
        <fieldset disabled={!canEdit} className={styles.plain}>
          <div className={styles.twoCols}>
            <label className="field">
              ชื่อชุดการ์ด
              <input className="input" name="title" defaultValue={deck.title} maxLength={120} required />
            </label>
            <label className="field">
              วิชา
              <input className="input" name="subject" defaultValue={deck.subject ?? ''} maxLength={40} />
            </label>
          </div>
          <label className="field">
            คำอธิบาย
            <textarea
              className={`input ${styles.textarea}`}
              name="description"
              defaultValue={deck.description ?? ''}
              maxLength={DECK_DESCRIPTION_MAX}
              rows={3}
              placeholder="เช่น บทที่ 2 เซลล์และออร์แกเนลล์ ใช้ทบทวนก่อนสอบกลางภาค"
              onChange={(event) => setDescriptionLength(event.target.value.length)}
            />
            <span className={styles.counter}>
              {descriptionLength}/{DECK_DESCRIPTION_MAX}
            </span>
          </label>
          <fieldset className={styles.plain}>
            <legend className={styles.legend}>สีปก</legend>
            <div className={styles.swatches}>
              {DECK_COLORS.map((item) => (
                <label
                  key={item}
                  className={styles.swatch}
                  data-deck-color={item}
                  data-selected={color === item}
                >
                  <input
                    type="radio"
                    name="color"
                    value={item}
                    checked={color === item}
                    onChange={() => setColor(item)}
                    aria-label={deckColorLabel[item]}
                  />
                  <span aria-hidden="true">Aa</span>
                </label>
              ))}
            </div>
          </fieldset>
          {canEdit && (
            <button
              type="submit"
              className="button"
              data-variant="primary"
              disabled={mutations.updateDetails.isPending}
            >
              บันทึกข้อมูลชุด
            </button>
          )}
        </fieldset>
      </form>
      <NoticeLine notice={notice} />
    </section>
  )
}

const retentionOptions = [
  { value: 0.8, label: '80% — ทบทวนน้อย ห่างกันนาน' },
  { value: 0.85, label: '85%' },
  { value: 0.9, label: '90% — แนะนำ' },
  { value: 0.95, label: '95% — จำแม่นมาก ทบทวนบ่อย' },
]

function StudySection({ deckId }: { deckId: string }) {
  const { preferences, isLoading } = useDeckPreferences(deckId)
  const save = useSaveDeckPreferences(deckId)
  const [notice, setNotice] = useState<Notice>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const parsed = deckPreferencesSchema.safeParse({
      newPerSession: data.get('newPerSession'),
      newOrder: data.get('newOrder'),
      direction: data.get('direction'),
      retention: data.get('retention'),
      autoSpeak: data.get('autoSpeak') === 'on',
    })
    if (!parsed.success) return setNotice({ kind: 'error', text: firstIssue(parsed.error) })
    try {
      await save.mutateAsync(parsed.data)
      setNotice({ kind: 'ok', text: 'บันทึกการตั้งค่าการทบทวนแล้ว' })
    } catch {
      setNotice({ kind: 'error', text: 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง' })
    }
  }

  if (isLoading) return <FormSkeleton sections={1} />

  const radio = (name: keyof DeckPreferences, value: string, label: string, detail?: string) => (
    <label className={styles.option}>
      <input type="radio" name={name} value={value} defaultChecked={String(preferences[name]) === value} />
      <span>
        <strong>{label}</strong>
        {detail && <span className={styles.muted}>{detail}</span>}
      </span>
    </label>
  )

  return (
    <section className="card" aria-labelledby="study-settings-title">
      <h2 id="study-settings-title">การทบทวนของฉัน</h2>
      <p className={styles.muted}>ตั้งค่านี้มีผลกับคุณคนเดียว เพื่อนที่ใช้ชุดเดียวกันตั้งของตัวเองได้</p>
      <form
        key={JSON.stringify(preferences)}
        className={styles.form}
        onSubmit={(event) => void submit(event)}
        noValidate
      >
        <div className={styles.twoCols}>
          <label className="field">
            การ์ดใหม่ต่อรอบ
            <input
              className="input"
              type="number"
              name="newPerSession"
              min={0}
              max={200}
              inputMode="numeric"
              defaultValue={preferences.newPerSession}
            />
          </label>
          <label className="field">
            เป้าหมายการจำ
            <select className="input" name="retention" defaultValue={String(preferences.retention)}>
              {retentionOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <fieldset className={styles.plain}>
          <legend className={styles.legend}>ถามด้านไหน</legend>
          <div className={styles.options}>
            {radio('direction', 'front', 'ถามด้านหน้า', 'ดูคำศัพท์ แล้วนึกความหมาย')}
            {radio('direction', 'back', 'ถามด้านหลัง', 'ดูความหมาย แล้วนึกคำศัพท์')}
            {radio('direction', 'mixed', 'สลับกัน', 'ฝึกได้ทั้งสองทาง')}
          </div>
        </fieldset>

        <fieldset className={styles.plain}>
          <legend className={styles.legend}>ลำดับการ์ดใหม่</legend>
          <div className={styles.options}>
            {radio('newOrder', 'ordered', 'ตามลำดับในชุด')}
            {radio('newOrder', 'random', 'สุ่ม')}
          </div>
        </fieldset>

        <label className={styles.check}>
          <input type="checkbox" name="autoSpeak" defaultChecked={preferences.autoSpeak} />
          อ่านออกเสียงอัตโนมัติทุกครั้งที่เปิดการ์ด
        </label>

        <button type="submit" className="button" data-variant="primary" disabled={save.isPending}>
          บันทึกการตั้งค่าการทบทวน
        </button>
      </form>
      <NoticeLine notice={notice} />
    </section>
  )
}

export function DeckSettingsPage() {
  const { deckId = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const { data: deck, isLoading, isError } = useDeck(deckId)
  const { data: role } = useDeckRole(deckId)
  const mutations = useDeckMutations(deckId)
  const [dangerNotice, setDangerNotice] = useState<Notice>(null)

  if (isLoading)
    return (
      <div className="container">
        <FormSkeleton sections={2} />
      </div>
    )
  if (isError || !deck) {
    return (
      <section className="container card">
        <h1>เปิดชุดการ์ดนี้ไม่ได้</h1>
        <Link to="/library">กลับไปคลังการ์ด</Link>
      </section>
    )
  }

  const isOwner = role === 'owner'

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
      setDangerNotice({ kind: 'error', text: 'ลบชุดไม่สำเร็จ ลองใหม่อีกครั้ง' })
    }
  }

  async function leaveDeck() {
    if (!deck || !user || !window.confirm(`ออกจากชุด “${deck.title}”? ถ้าจะกลับมาต้องขอลิงก์ใหม่`)) return
    try {
      await removeMember(deck.id, user.id)
      await queryClient.invalidateQueries({ queryKey: deckKeys.all })
      navigate('/library', { replace: true })
    } catch {
      setDangerNotice({ kind: 'error', text: 'ออกจากชุดไม่สำเร็จ ลองใหม่อีกครั้ง' })
    }
  }

  return (
    <section className={`container ${styles.page}`} aria-labelledby="settings-title">
      <div>
        <p className={styles.muted}>
          <Link to={`/decks/${deck.id}`}>← {deck.title}</Link>
        </p>
        <h1 id="settings-title">ตั้งค่าชุดการ์ด</h1>
      </div>

      <DetailsSection key={`${deck.id}-${deck.color}-${deck.title}`} deck={deck} canEdit={isOwner} />
      <StudySection deckId={deck.id} />

      {isOwner && (
        <section className="card" aria-labelledby="share-title">
          <h2 id="share-title">การแชร์</h2>
          <p className={styles.muted}>สร้างลิงก์ใหม่ได้ทุกเมื่อ ลิงก์เก่ายังใช้ได้จนกว่าจะหมดอายุหรือถูกยกเลิก</p>
          <div className={styles.row}>
            <ShareSheet deckId={deck.id} deckTitle={deck.title} label="แชร์ชุดนี้" variant="primary" />
            <Link className="button" to={`/decks/${deck.id}/share`}>
              จัดการลิงก์และคนที่เข้าถึง
            </Link>
          </div>
        </section>
      )}

      <section className={`card ${styles.danger}`} aria-labelledby="danger-title">
        <h2 id="danger-title">{isOwner ? 'ลบชุดการ์ด' : 'ออกจากชุดนี้'}</h2>
        <p className={styles.muted}>
          {isOwner
            ? 'การ์ดทุกใบ ประวัติการทบทวน และลิงก์แชร์ของชุดนี้จะถูกลบ เพื่อนที่ได้รับแชร์จะเปิดไม่ได้อีก'
            : 'ชุดนี้จะหายจากคลังของคุณ ถ้าจะกลับมาต้องขอลิงก์ใหม่จากเจ้าของ'}
        </p>
        <button
          type="button"
          className={`button ${styles.dangerButton}`}
          disabled={mutations.deleteDeck.isPending}
          onClick={() => void (isOwner ? removeDeck() : leaveDeck())}
        >
          {isOwner ? 'ลบชุดการ์ดนี้' : 'ออกจากชุดนี้'}
        </button>
        <NoticeLine notice={dangerNotice} />
      </section>
    </section>
  )
}
