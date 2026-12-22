import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { CopyButton } from '../friends/CopyButton'
import type { ShareRole } from '../friends/friendsApi'
import { formatExpiry, inviteUrl, roleText } from '../friends/inviteText'
import { QrCode } from '../friends/QrCode'
import { useInviteActions } from '../friends/useFriends'
import styles from './ShareSheet.module.css'

const roles: ShareRole[] = ['viewer', 'copier', 'editor']

type ShareSheetProps = {
  deckId: string
  deckTitle: string
  label?: string
  variant?: 'primary' | 'soft'
}

export function ShareSheet({ deckId, deckTitle, label = 'แชร์', variant }: ShareSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [role, setRole] = useState<ShareRole>('viewer')
  const [friendsOnly, setFriendsOnly] = useState(false)
  const [created, setCreated] = useState<{ url: string; expiresAt: string; role: ShareRole } | null>(null)
  const { create } = useInviteActions(deckId)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const resetOnClose = () => create.reset()
    const closeOnBackdrop = (event: MouseEvent) => {
      if (event.target === dialog) dialog.close()
    }
    dialog.addEventListener('close', resetOnClose)
    dialog.addEventListener('click', closeOnBackdrop)
    return () => {
      dialog.removeEventListener('close', resetOnClose)
      dialog.removeEventListener('click', closeOnBackdrop)
    }
  }, [create])

  function open() {
    setCreated(null)
    dialogRef.current?.showModal()
  }

  async function makeLink() {
    const result = await create.mutateAsync({ deckId, role, friendsOnly, hours: 168, maxUses: null })
    setCreated({ url: inviteUrl(result.token), expiresAt: result.expiresAt, role })
  }

  async function nativeShare() {
    if (!created) return
    try {
      await navigator.share({ title: `ชุดการ์ด “${deckTitle}” บน SnapCard`, url: created.url })
    } catch {
      return
    }
  }

  return (
    <>
      <button type="button" className="button" data-variant={variant} onClick={open}>
        <Icon name="link" size={18} />
        {label}
      </button>
      <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={titleId}>
        <div className={styles.body}>
          <div className={styles.head}>
            <h2 id={titleId}>แชร์ “{deckTitle}”</h2>
            <button
              type="button"
              className={styles.close}
              aria-label="ปิด"
              onClick={() => dialogRef.current?.close()}
            >
              ×
            </button>
          </div>

          {created ? (
            <div className={styles.result}>
              <QrCode value={created.url} label={`คิวอาร์โค้ดลิงก์แชร์ ${deckTitle}`} size={164} />
              <div className={styles.resultText}>
                <p className={styles.muted}>
                  {roleText[created.role].label} · {friendsOnly ? 'เฉพาะเพื่อน' : 'ทุกคนที่มีลิงก์'} ·{' '}
                  {formatExpiry(created.expiresAt)}
                </p>
                <input
                  className="input"
                  readOnly
                  value={created.url}
                  aria-label="ลิงก์แชร์"
                  onFocus={(event) => event.currentTarget.select()}
                />
                <div className={styles.row}>
                  <CopyButton text={created.url} label="คัดลอกลิงก์" />
                  {'share' in navigator && (
                    <button type="button" className="button" onClick={() => void nativeShare()}>
                      ส่งต่อ…
                    </button>
                  )}
                </div>
                <button type="button" className={styles.textButton} onClick={() => setCreated(null)}>
                  สร้างลิงก์แบบอื่น
                </button>
              </div>
            </div>
          ) : (
            <>
              <fieldset className={styles.roles}>
                <legend>คนที่เปิดลิงก์ทำอะไรได้</legend>
                {roles.map((item) => (
                  <label
                    key={item}
                    className={styles.role}
                    data-selected={role === item}
                    aria-label={roleText[item].label}
                  >
                    <input
                      type="radio"
                      name={`${titleId}-role`}
                      checked={role === item}
                      onChange={() => setRole(item)}
                    />
                    <span>
                      <strong>{roleText[item].label}</strong>
                      <span className={styles.muted}>{roleText[item].detail}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={friendsOnly}
                  onChange={(event) => setFriendsOnly(event.target.checked)}
                />
                จำกัดให้เปิดได้เฉพาะเพื่อนของฉัน
              </label>
              <p className={styles.muted}>
                {friendsOnly
                  ? 'คนที่ยังไม่เป็นเพื่อนกับคุณจะเปิดลิงก์นี้ไม่ได้'
                  : 'ไม่ต้องเป็นเพื่อนกันก็เปิดได้ ใครมีลิงก์ก็เข้าสู่ระบบแล้วเพิ่มชุดนี้ได้เลย'}
              </p>
              <button
                type="button"
                className="button"
                data-variant="primary"
                disabled={create.isPending}
                onClick={() => void makeLink()}
              >
                {create.isPending ? 'กำลังสร้าง…' : 'สร้างลิงก์ (ใช้ได้ 7 วัน)'}
              </button>
              {create.isError && (
                <p role="alert" className={styles.error}>
                  สร้างลิงก์ไม่สำเร็จ วันนี้อาจสร้างครบ 20 ลิงก์แล้ว
                </p>
              )}
            </>
          )}

          <Link
            className={styles.manage}
            to={`/decks/${deckId}/share`}
            onClick={() => dialogRef.current?.close()}
          >
            ตั้งวันหมดอายุเอง จัดการลิงก์และคนที่เข้าถึง →
          </Link>
        </div>
      </dialog>
    </>
  )
}
