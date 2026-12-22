import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { useDeck, useDeckRole } from '../decks/useDecks'
import { CopyButton } from '../friends/CopyButton'
import type { InviteSummary, ShareRole } from '../friends/friendsApi'
import { formatExpiry, inviteUrl, roleText } from '../friends/inviteText'
import { QrCode } from '../friends/QrCode'
import { useDeckMembers, useInviteActions, useInvites, useMemberActions } from '../friends/useFriends'
import styles from './ShareDeckPage.module.css'
import { FormSkeleton } from '../../components/Skeleton'

const roles: ShareRole[] = ['viewer', 'copier', 'editor']
const expiryOptions = [
  { hours: 24, label: '1 วัน' },
  { hours: 168, label: '7 วัน' },
  { hours: 720, label: '30 วัน' },
]
const maxUseOptions = [
  { value: '', label: 'ไม่จำกัด' },
  { value: '1', label: '1 คน' },
  { value: '5', label: '5 คน' },
  { value: '40', label: '40 คน (ทั้งห้อง)' },
]

function InviteRow({ invite, onRevoke }: { invite: InviteSummary; onRevoke: () => void }) {
  return (
    <li className={styles.row}>
      <div className={styles.rowText}>
        <strong>{invite.role ? roleText[invite.role].label : 'ลิงก์'}</strong>
        <span className={styles.muted}>
          {invite.friendsOnly ? 'เฉพาะเพื่อน · ' : 'ทุกคนที่มีลิงก์ · '}
          ใช้แล้ว {invite.useCount}
          {invite.maxUses ? `/${invite.maxUses}` : ''} ครั้ง · {formatExpiry(invite.expiresAt)}
        </span>
      </div>
      <button type="button" className={`${styles.textButton} ${styles.danger}`} onClick={onRevoke}>
        ยกเลิกลิงก์
      </button>
    </li>
  )
}

export function ShareDeckPage() {
  const { deckId = '' } = useParams()
  const { data: deck, isLoading } = useDeck(deckId)
  const { data: role } = useDeckRole(deckId)
  const { data: invites } = useInvites(deckId)
  const inviteActions = useInviteActions(deckId)
  const { data: members } = useDeckMembers(deckId)
  const memberActions = useMemberActions(deckId)
  const [created, setCreated] = useState<{ url: string; role: ShareRole; expiresAt: string } | null>(null)
  const [selectedRole, setSelectedRole] = useState<ShareRole>('viewer')

  if (isLoading)
    return (
      <div className="container">
        <FormSkeleton sections={2} />
      </div>
    )
  if (!deck || (role && role !== 'owner')) {
    return (
      <section className="container card">
        <h1>แชร์ชุดนี้ไม่ได้</h1>
        <p>เฉพาะเจ้าของชุดการ์ดเท่านั้นที่สร้างลิงก์แชร์ได้</p>
        <Link to="/library">กลับไปคลังการ์ด</Link>
      </section>
    )
  }

  async function createLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const hours = Number(data.get('hours'))
    const maxUses = data.get('maxUses') ? Number(data.get('maxUses')) : null
    const result = await inviteActions.create.mutateAsync({
      deckId,
      role: selectedRole,
      friendsOnly: data.get('friendsOnly') === 'on',
      hours: expiryOptions.some((option) => option.hours === hours) ? hours : 168,
      maxUses,
    })
    setCreated({ url: inviteUrl(result.token), role: selectedRole, expiresAt: result.expiresAt })
  }

  function revoke(invite: InviteSummary) {
    if (window.confirm('ยกเลิกลิงก์นี้? คนที่ยังไม่เคยเปิดจะใช้ลิงก์นี้ไม่ได้ (คนที่เข้าร่วมแล้วยังอยู่)')) {
      inviteActions.revoke.mutate(invite.id)
    }
  }

  function removeMember(userId: string, name: string) {
    if (window.confirm(`ยกเลิกสิทธิ์ของ ${name} ในชุดนี้?`)) memberActions.remove.mutate(userId)
  }

  return (
    <section className={`container ${styles.page}`} aria-labelledby="share-title">
      <div>
        <p className={styles.muted}>
          <Link to={`/decks/${deck.id}`}>{deck.title}</Link> · {deck.cards.length} ใบ
        </p>
        <h1 id="share-title">แชร์ชุดการ์ด</h1>
      </div>

      <div className={styles.layout}>
        <form className={`card ${styles.form}`} onSubmit={(event) => void createLink(event)}>
          <h2>สร้างลิงก์ใหม่</h2>
          <fieldset className={styles.roles}>
            <legend>คนที่เปิดลิงก์ทำอะไรได้</legend>
            {roles.map((item) => (
              <label
                key={item}
                className={styles.roleOption}
                data-selected={selectedRole === item}
                aria-label={roleText[item].label}
              >
                <input
                  type="radio"
                  name="role"
                  value={item}
                  checked={selectedRole === item}
                  onChange={() => setSelectedRole(item)}
                />
                <span>
                  <strong>{roleText[item].label}</strong>
                  <span className={styles.muted}>{roleText[item].detail}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className={styles.selects}>
            <label className="field">
              หมดอายุใน
              <select className="input" name="hours" defaultValue="168">
                {expiryOptions.map((option) => (
                  <option key={option.hours} value={option.hours}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              ใช้ได้สูงสุด
              <select className="input" name="maxUses" defaultValue="">
                {maxUseOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className={styles.check}>
            <input type="checkbox" name="friendsOnly" />
            จำกัดให้เปิดได้เฉพาะเพื่อนของฉัน
          </label>
          <p className={styles.muted}>ถ้าไม่ติ๊ก ใครมีลิงก์ก็เปิดได้โดยไม่ต้องเป็นเพื่อนกัน อยากจำกัดคนให้ตั้ง “ใช้ได้สูงสุด”</p>
          <button
            type="submit"
            className="button"
            data-variant="primary"
            disabled={inviteActions.create.isPending}
          >
            สร้างลิงก์
          </button>
          {inviteActions.create.isError && (
            <p role="alert" className={styles.error}>
              สร้างลิงก์ไม่สำเร็จ วันนี้อาจสร้างครบ 20 ลิงก์แล้ว
            </p>
          )}
        </form>

        <div className={styles.side}>
          {created && (
            <section className={`card ${styles.created}`} aria-labelledby="created-title" aria-live="polite">
              <h2 id="created-title">ลิงก์พร้อมส่งแล้ว</h2>
              <QrCode value={created.url} label={`คิวอาร์โค้ดลิงก์ ${roleText[created.role].label}`} />
              <p className={styles.muted}>
                สิทธิ์: {roleText[created.role].label} · {formatExpiry(created.expiresAt)}
              </p>
              <input
                className="input"
                readOnly
                value={created.url}
                aria-label="ลิงก์แชร์"
                onFocus={(event) => event.currentTarget.select()}
              />
              <CopyButton text={created.url} label="คัดลอกลิงก์" />
              <p className={styles.note}>ลิงก์นี้แสดงครั้งเดียว ระบบเก็บไว้แบบเข้ารหัส ถ้าทำหายให้สร้างใหม่</p>
            </section>
          )}

          <section className="card" aria-labelledby="active-title">
            <h2 id="active-title">ลิงก์ที่ยังใช้ได้ ({invites?.length ?? 0})</h2>
            {invites?.length === 0 && <p className={styles.muted}>ยังไม่มีลิงก์ที่เปิดอยู่</p>}
            <ul className={styles.list}>
              {invites?.map((invite) => (
                <InviteRow key={invite.id} invite={invite} onRevoke={() => revoke(invite)} />
              ))}
            </ul>
          </section>

          <section className="card" aria-labelledby="members-title">
            <h2 id="members-title">คนที่เข้าถึงชุดนี้ ({members?.length ?? 0})</h2>
            {members?.length === 0 && <p className={styles.muted}>ยังไม่มีใครเข้าร่วม</p>}
            <ul className={styles.list}>
              {members?.map((member) => (
                <li key={member.userId} className={styles.row}>
                  <span className={styles.rowText}>
                    <strong>{member.displayName}</strong>
                  </span>
                  <label className="visually-hidden" htmlFor={`role-${member.userId}`}>
                    สิทธิ์ของ {member.displayName}
                  </label>
                  <select
                    id={`role-${member.userId}`}
                    className={`input ${styles.roleSelect}`}
                    value={member.role}
                    onChange={(event) =>
                      memberActions.changeRole.mutate({
                        userId: member.userId,
                        role: event.target.value as ShareRole,
                      })
                    }
                  >
                    {roles.map((item) => (
                      <option key={item} value={item}>
                        {roleText[item].label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={`${styles.textButton} ${styles.danger}`}
                    onClick={() => removeMember(member.userId, member.displayName)}
                  >
                    เอาออก
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </section>
  )
}
