import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { useAuth } from '../auth/authContext'
import { useProfile } from '../auth/useProfile'
import { CopyButton } from './CopyButton'
import styles from './FriendsPage.module.css'
import { updateDisplayName, type Friend } from './friendsApi'
import { formatExpiry, friendRequestText, inviteUrl } from './inviteText'
import { QrCode } from './QrCode'
import { useFriendActions, useFriendList, useInviteActions } from './useFriends'
import { ListSkeleton } from '../../components/Skeleton'

const friendCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .transform((value) => value.replace(/[^A-Z0-9]/g, ''))
  .pipe(z.string().length(8, 'รหัสเพื่อนมี 8 ตัวอักษร เช่น K7Q2-M9XA'))
  .transform((value) => `${value.slice(0, 4)}-${value.slice(4)}`)

const displayNameSchema = z.string().trim().min(1, 'ใส่ชื่ออย่างน้อย 1 ตัวอักษร').max(40, 'ชื่อยาวได้ไม่เกิน 40 ตัวอักษร')

function initials(name: string) {
  return Array.from(name.trim())[0]?.toUpperCase() ?? '?'
}

function FriendRow({ friend, children }: { friend: Friend; children: React.ReactNode }) {
  return (
    <li className={styles.friend}>
      <span className={styles.avatar} aria-hidden="true">
        {initials(friend.displayName)}
      </span>
      <span className={styles.friendName}>{friend.displayName}</span>
      <span className={styles.friendActions}>{children}</span>
    </li>
  )
}

function MyCodeCard() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const { data: profile } = useProfile()
  const invites = useInviteActions(null)
  const [link, setLink] = useState<{ url: string; expiresAt: string } | null>(null)
  const [nameMessage, setNameMessage] = useState('')
  const [isEditingName, setIsEditingName] = useState(false)

  async function createLink() {
    const created = await invites.create.mutateAsync({
      deckId: null,
      role: null,
      friendsOnly: false,
      hours: 168,
      maxUses: 20,
    })
    setLink({ url: inviteUrl(created.token), expiresAt: created.expiresAt })
  }

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = displayNameSchema.safeParse(new FormData(event.currentTarget).get('displayName'))
    if (!parsed.success) return setNameMessage(parsed.error.issues[0]?.message ?? 'ชื่อไม่ถูกต้อง')
    if (!user) return
    try {
      await updateDisplayName(user.id, parsed.data)
      await queryClient.invalidateQueries({ queryKey: ['profile', user.id] })
      setIsEditingName(false)
      setNameMessage('')
    } catch {
      setNameMessage('บันทึกชื่อไม่สำเร็จ ลองใหม่อีกครั้ง')
    }
  }

  async function share() {
    if (!link) return
    try {
      await navigator.share({ title: 'มาเป็นเพื่อนกันใน SnapCard', url: link.url })
    } catch {
      return
    }
  }

  return (
    <section className={`card ${styles.codeCard}`} aria-labelledby="my-code-title">
      <h2 id="my-code-title">รหัสเพื่อนของฉัน</h2>
      <p className={styles.code} aria-label={`รหัสเพื่อน ${profile?.friend_code.split('').join(' ') ?? ''}`}>
        {profile?.friend_code ?? '····-····'}
      </p>
      {profile && <CopyButton text={profile.friend_code} label="คัดลอกรหัส" />}

      {isEditingName ? (
        <form className={styles.nameForm} onSubmit={(event) => void saveName(event)} noValidate>
          <label className="field">
            ชื่อที่เพื่อนเห็น
            <input className="input" name="displayName" defaultValue={profile?.display_name} maxLength={40} />
          </label>
          <div className={styles.inline}>
            <button type="submit" className="button" data-variant="primary">
              บันทึก
            </button>
            <button type="button" className="button" onClick={() => setIsEditingName(false)}>
              ยกเลิก
            </button>
          </div>
        </form>
      ) : (
        <p className={styles.muted}>
          เพื่อนจะเห็นชื่อ “{profile?.display_name ?? '…'}”{' '}
          <button type="button" className={styles.textButton} onClick={() => setIsEditingName(true)}>
            เปลี่ยนชื่อ
          </button>
        </p>
      )}
      {nameMessage && (
        <p role="alert" className={styles.error}>
          {nameMessage}
        </p>
      )}

      <div className={styles.divider} />
      {link ? (
        <div className={styles.linkBox}>
          <QrCode value={link.url} label="คิวอาร์โค้ดลิงก์ชวนเพื่อน" />
          <div className={styles.linkText}>
            <p className={styles.muted}>
              ให้เพื่อนสแกน หรือส่งลิงก์นี้ · {formatExpiry(link.expiresAt)} · ใช้ได้ 20 ครั้ง
            </p>
            <input
              className="input"
              readOnly
              value={link.url}
              aria-label="ลิงก์ชวนเพื่อน"
              onFocus={(event) => event.currentTarget.select()}
            />
            <div className={styles.inline}>
              <CopyButton text={link.url} label="คัดลอกลิงก์" />
              {'share' in navigator && (
                <button type="button" className="button" onClick={() => void share()}>
                  แชร์…
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="button"
          data-variant="soft"
          disabled={invites.create.isPending}
          onClick={() => void createLink()}
        >
          สร้างลิงก์ + QR ชวนเพื่อน
        </button>
      )}
      {invites.create.isError && (
        <p role="alert" className={styles.error}>
          สร้างลิงก์ไม่สำเร็จ วันนี้อาจสร้างครบ 20 ลิงก์แล้ว
        </p>
      )}
    </section>
  )
}

function AddFriendForm() {
  const actions = useFriendActions()
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const parsed = friendCodeSchema.safeParse(new FormData(form).get('code'))
    if (!parsed.success)
      return setMessage({ kind: 'error', text: parsed.error.issues[0]?.message ?? 'รหัสไม่ถูกต้อง' })
    try {
      const result = await actions.send.mutateAsync(parsed.data)
      const ok =
        result === 'requested' ||
        result === 'accepted' ||
        result === 'pending' ||
        result === 'already_friends'
      setMessage({ kind: ok ? 'ok' : 'error', text: friendRequestText[result] })
      if (ok) form.reset()
    } catch {
      setMessage({ kind: 'error', text: 'ส่งคำขอไม่สำเร็จ ลองใหม่อีกครั้ง' })
    }
  }

  return (
    <section className="card" aria-labelledby="add-friend-title">
      <h2 id="add-friend-title">เพิ่มเพื่อนด้วยรหัส</h2>
      <form className={styles.addForm} onSubmit={(event) => void submit(event)} noValidate>
        <label className="field">
          รหัสเพื่อน
          <input
            className={`input ${styles.codeInput}`}
            name="code"
            placeholder="XXXX-XXXX"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={12}
          />
        </label>
        <button type="submit" className="button" data-variant="primary" disabled={actions.send.isPending}>
          ส่งคำขอ
        </button>
      </form>
      {message && (
        <p
          role={message.kind === 'error' ? 'alert' : 'status'}
          className={message.kind === 'error' ? styles.error : styles.ok}
        >
          {message.text}
        </p>
      )}
    </section>
  )
}

export function FriendsPage() {
  const { data: friends, isLoading, isError, refetch } = useFriendList()
  const actions = useFriendActions()
  const incoming =
    friends?.filter((friend) => friend.direction === 'incoming' && friend.status === 'pending') ?? []
  const outgoing =
    friends?.filter((friend) => friend.direction === 'outgoing' && friend.status === 'pending') ?? []
  const mutual = friends?.filter((friend) => friend.status === 'accepted') ?? []
  const blocked = friends?.filter((friend) => friend.status === 'blocked') ?? []

  function confirmRemove(friend: Friend) {
    if (window.confirm(`เลิกเป็นเพื่อนกับ ${friend.displayName}? ชุดการ์ดที่แชร์กันไว้ยังอยู่เหมือนเดิม`)) {
      actions.remove.mutate(friend.userId)
    }
  }

  function confirmBlock(friend: Friend) {
    if (
      window.confirm(
        `บล็อก ${friend.displayName}? จะเลิกเป็นเพื่อน ลิงก์ของกันและกันจะใช้ไม่ได้ และสิทธิ์ในชุดการ์ดที่แชร์กันจะถูกยกเลิก`,
      )
    ) {
      actions.block.mutate(friend.userId)
    }
  }

  return (
    <section className={`container ${styles.page}`} aria-labelledby="friends-title">
      <div>
        <h1 id="friends-title">เพื่อน</h1>
        <p className={styles.muted}>เพิ่มเพื่อนด้วยรหัสหรือ QR แล้วแชร์ชุดการ์ดให้กันได้จากหน้าชุดการ์ด</p>
      </div>

      <div className={styles.layout}>
        <div className={styles.side}>
          <MyCodeCard />
          <AddFriendForm />
        </div>

        <div className={styles.main}>
          {isLoading && <ListSkeleton rows={3} label="กำลังโหลดรายชื่อเพื่อน…" />}
          {isError && (
            <p role="alert" className={styles.error}>
              โหลดรายชื่อเพื่อนไม่สำเร็จ{' '}
              <button type="button" className="button" onClick={() => void refetch()}>
                ลองใหม่
              </button>
            </p>
          )}

          {incoming.length > 0 && (
            <section className={`card ${styles.requests}`} aria-labelledby="incoming-title">
              <h2 id="incoming-title">คำขอเป็นเพื่อน ({incoming.length})</h2>
              <ul className={styles.list}>
                {incoming.map((friend) => (
                  <FriendRow key={friend.userId} friend={friend}>
                    <button
                      type="button"
                      className="button"
                      data-variant="primary"
                      onClick={() => actions.respond.mutate({ userId: friend.userId, accept: true })}
                    >
                      ตอบรับ
                    </button>
                    <button
                      type="button"
                      className="button"
                      onClick={() => actions.respond.mutate({ userId: friend.userId, accept: false })}
                    >
                      ปฏิเสธ
                    </button>
                  </FriendRow>
                ))}
              </ul>
            </section>
          )}

          <section className="card" aria-labelledby="mutual-title">
            <h2 id="mutual-title">เพื่อนของฉัน ({mutual.length})</h2>
            {friends && mutual.length === 0 && (
              <p className={styles.muted}>ยังไม่มีเพื่อน ส่งรหัสหรือ QR ให้เพื่อนสแกนเพื่อเริ่มแชร์ชุดการ์ดกัน</p>
            )}
            <ul className={styles.list}>
              {mutual.map((friend) => (
                <FriendRow key={friend.userId} friend={friend}>
                  <button type="button" className={styles.textButton} onClick={() => confirmRemove(friend)}>
                    เลิกเป็นเพื่อน
                  </button>
                  <button
                    type="button"
                    className={`${styles.textButton} ${styles.danger}`}
                    onClick={() => confirmBlock(friend)}
                  >
                    บล็อก
                  </button>
                </FriendRow>
              ))}
            </ul>
          </section>

          {outgoing.length > 0 && (
            <section className="card" aria-labelledby="outgoing-title">
              <h2 id="outgoing-title">รอเพื่อนตอบรับ ({outgoing.length})</h2>
              <ul className={styles.list}>
                {outgoing.map((friend) => (
                  <FriendRow key={friend.userId} friend={friend}>
                    <button
                      type="button"
                      className={styles.textButton}
                      onClick={() => actions.remove.mutate(friend.userId)}
                    >
                      ยกเลิกคำขอ
                    </button>
                  </FriendRow>
                ))}
              </ul>
            </section>
          )}

          {blocked.length > 0 && (
            <details className="card">
              <summary>ผู้ใช้ที่บล็อกไว้ ({blocked.length})</summary>
              <ul className={styles.list}>
                {blocked.map((friend) => (
                  <FriendRow key={friend.userId} friend={friend}>
                    <button
                      type="button"
                      className={styles.textButton}
                      onClick={() => actions.remove.mutate(friend.userId)}
                    >
                      เลิกบล็อก
                    </button>
                  </FriendRow>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
    </section>
  )
}
