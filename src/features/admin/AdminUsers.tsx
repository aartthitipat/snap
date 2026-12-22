import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import type { AdminUser } from './adminApi'
import styles from './AdminPage.module.css'
import { describeLastSeen, describeSuspension, suspensionChoices } from './adminText'
import { LoadState } from './LoadState'
import { Pager } from './Pager'
import { useAdminMutations, useAdminUsers } from './useAdmin'

const DEFAULT_DAYS = 7

function SuspendDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [days, setDays] = useState(DEFAULT_DAYS)
  const { suspension } = useAdminMutations()

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  return (
    <dialog ref={dialogRef} className={styles.dialog} aria-labelledby="suspend-title" onClose={onClose}>
      <h2 id="suspend-title">ระงับ {user.name}</h2>
      <p className={styles.muted}>
        เข้าสู่ระบบใหม่ไม่ได้ และลิงก์แชร์ของเขาจะถูกปิดทันที ถ้าเปิดเว็บค้างอยู่อาจใช้ต่อได้อีกไม่เกิน 1 ชั่วโมง การ์ดของเขาไม่ถูกลบ
      </p>
      <fieldset className={styles.choices}>
        <legend>ระงับนานเท่าไร</legend>
        {suspensionChoices.map((choice) => (
          <label key={choice.days} data-checked={days === choice.days}>
            <input
              type="radio"
              name="suspend-days"
              checked={days === choice.days}
              onChange={() => setDays(choice.days)}
            />
            {choice.label}
          </label>
        ))}
      </fieldset>
      {suspension.isError && (
        <p role="alert" className={styles.error}>
          ระงับไม่สำเร็จ ลองใหม่อีกครั้ง
        </p>
      )}
      <div className={styles.dialogActions}>
        <button type="button" className="button" onClick={onClose}>
          ยกเลิก
        </button>
        <button
          type="button"
          className={`button ${styles.dangerButton}`}
          disabled={suspension.isPending}
          onClick={() => suspension.mutate({ userId: user.id, days }, { onSuccess: onClose })}
        >
          {suspension.isPending ? 'กำลังระงับ…' : 'ระงับบัญชี'}
        </button>
      </div>
    </dialog>
  )
}

function UserRow({ user, onSuspend }: { user: AdminUser; onSuspend: () => void }) {
  const { suspension } = useAdminMutations()

  function lift() {
    if (window.confirm(`ให้ ${user.name} กลับมาใช้งานได้?`)) {
      suspension.mutate({ userId: user.id, days: null })
    }
  }

  return (
    <li className={styles.row}>
      <span className={styles.avatar} aria-hidden="true">
        {Array.from(user.name)[0] ?? '?'}
      </span>
      <div className={styles.rowText}>
        <p className={styles.rowTitle}>
          <strong>{user.name}</strong>
          {user.is_admin && <span className={styles.badge}>แอดมิน</span>}
          {user.suspended_until && (
            <span className={styles.badge} data-tone="bad">
              {describeSuspension(user.suspended_until)}
            </span>
          )}
        </p>
        <p className={styles.muted}>
          {user.email ?? 'ไม่มีอีเมล'} · {describeLastSeen(user.last_sign_in_at)}
        </p>
        <p className={styles.muted}>
          {user.decks.toLocaleString('th-TH')} ชุด · ทบทวน 30 วัน {user.reviews_month.toLocaleString('th-TH')}{' '}
          ครั้ง
        </p>
        {suspension.isError && (
          <p role="alert" className={styles.errorText}>
            ยกเลิกการระงับไม่สำเร็จ ลองใหม่อีกครั้ง
          </p>
        )}
      </div>
      {!user.is_admin &&
        (user.suspended_until ? (
          <button type="button" className="button" disabled={suspension.isPending} onClick={lift}>
            ยกเลิกการระงับ
          </button>
        ) : (
          <button type="button" className={`button ${styles.quietDanger}`} onClick={onSuspend}>
            ระงับ<span className="visually-hidden"> {user.name}</span>
          </button>
        ))}
    </li>
  )
}

export function AdminUsers() {
  const [params, setParams] = useSearchParams()
  const onlySuspended = params.get('suspended') === '1'
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [target, setTarget] = useState<AdminUser | null>(null)
  const { data, isError, refetch, isPlaceholderData } = useAdminUsers(search, onlySuspended, page)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(draft.trim())
    setPage(0)
  }

  return (
    <section className="card" aria-labelledby="users-title">
      <div className={styles.cardHead}>
        <h2 id="users-title">ผู้ใช้{data && ` (${data.total.toLocaleString('th-TH')})`}</h2>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={onlySuspended}
            onChange={(event) => {
              setParams(event.target.checked ? { suspended: '1' } : {}, { replace: true })
              setPage(0)
            }}
          />
          เฉพาะที่ถูกระงับ
        </label>
      </div>
      <form role="search" className={styles.search} onSubmit={submit}>
        <label className="field">
          ค้นหา
          <input
            className="input"
            type="search"
            value={draft}
            maxLength={100}
            placeholder="ชื่อ, รหัสเพื่อน หรืออีเมลเต็ม"
            onChange={(event) => setDraft(event.target.value)}
          />
        </label>
        <button type="submit" className="button" data-variant="primary">
          ค้นหา
        </button>
      </form>
      {data ? (
        <div data-stale={isPlaceholderData} className={styles.results}>
          {data.users.length === 0 && <p className={styles.muted}>ไม่พบผู้ใช้ที่ตรงกับเงื่อนไข</p>}
          <ul className={styles.list}>
            {data.users.map((user) => (
              <UserRow key={user.id} user={user} onSuspend={() => setTarget(user)} />
            ))}
          </ul>
          <Pager page={page} total={data.total} onChange={setPage} />
        </div>
      ) : (
        <LoadState isError={isError} onRetry={() => void refetch()} />
      )}
      {target && <SuspendDialog user={target} onClose={() => setTarget(null)} />}
    </section>
  )
}
