import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'
import { Logo } from '../../components/Logo'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from '../auth/authContext'
import { acceptInvite, previewInvite } from '../friends/friendsApi'
import { acceptResultText, inviteProblemText, isInviteToken, roleText } from '../friends/inviteText'
import styles from './InvitePage.module.css'
import { Credit } from '../../components/Credit'
import { Bone, SkeletonRegion } from '../../components/Skeleton'

export function InvitePage() {
  const { token } = useParams()
  const validToken = isInviteToken(token) ? token : null
  const { user, isLoading: isAuthLoading } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const preview = useQuery({
    queryKey: ['invite-preview', validToken, user?.id ?? 'anon'],
    enabled: isSupabaseConfigured && Boolean(validToken) && !isAuthLoading,
    queryFn: () => previewInvite(validToken ?? ''),
    retry: false,
  })

  const accept = useMutation({
    mutationFn: () => acceptInvite(validToken ?? ''),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries()
      if (
        result.kind === 'deck' &&
        result.deckId &&
        ['joined', 'already_member', 'own_invite'].includes(result.result)
      ) {
        navigate(`/decks/${result.deckId}`, { replace: true })
      } else if (result.kind === 'friend' && result.result === 'joined') {
        navigate('/friends', { replace: true })
      }
    },
  })

  const info = preview.data
  const problem = !validToken ? 'not_found' : info?.problem
  const nextPath = `/i/${validToken ?? ''}`

  return (
    <main className={styles.page}>
      <div className={styles.brand}>
        <Logo />
      </div>
      <section className={`card ${styles.card}`} aria-labelledby="invite-title" aria-busy={preview.isLoading}>
        {!info && !problem && !preview.isError && (
          <SkeletonRegion label="กำลังเปิดลิงก์…" className={styles.skeleton}>
            <h1 id="invite-title" className="visually-hidden">
              กำลังเปิดลิงก์…
            </h1>
            <Bone width="45%" height="14px" />
            <Bone width="75%" height="32px" />
            <Bone width="30%" height="14px" />
            <Bone height="56px" radius="12px" />
            <Bone width="180px" height="44px" radius="var(--radius-control)" />
          </SkeletonRegion>
        )}
        {preview.isError && <h1 id="invite-title">เปิดลิงก์ไม่สำเร็จ</h1>}
        {preview.isError && (
          <p role="alert" className={styles.error}>
            ตรวจการเชื่อมต่อแล้วลองใหม่
          </p>
        )}

        {problem && (
          <>
            <h1 id="invite-title">ลิงก์นี้ใช้ไม่ได้</h1>
            <p>{inviteProblemText[problem]}</p>
          </>
        )}

        {info && !problem && info.kind === 'deck' && (
          <>
            <p className={styles.eyebrow}>{info.inviterName} แชร์ชุดการ์ดให้คุณ</p>
            <h1 id="invite-title">{info.deckTitle}</h1>
            <p className={styles.meta}>
              {info.deckSubject || 'ทั่วไป'} · {info.cardCount} ใบ
            </p>
            {info.role && (
              <p className={styles.role}>
                <strong>{roleText[info.role].label}</strong> — {roleText[info.role].detail}
              </p>
            )}
          </>
        )}

        {info && !problem && info.kind === 'friend' && (
          <>
            <p className={styles.eyebrow}>คำชวนเป็นเพื่อน</p>
            <h1 id="invite-title">{info.inviterName} ชวนคุณเป็นเพื่อน</h1>
            <p className={styles.meta}>เป็นเพื่อนกันแล้วจะแชร์ชุดการ์ดให้กันได้ง่ายขึ้น</p>
          </>
        )}

        {accept.data && accept.data.result !== 'joined' && (
          <p role="status" className={styles.notice}>
            {acceptResultText(accept.data.result)}
          </p>
        )}
        {accept.isError && (
          <p role="alert" className={styles.error}>
            รับคำชวนไม่สำเร็จ ลองใหม่อีกครั้ง
          </p>
        )}

        <div className={styles.actions}>
          {info && !problem && user && (
            <button
              type="button"
              className="button"
              data-variant="primary"
              disabled={accept.isPending}
              onClick={() => accept.mutate()}
            >
              {info.kind === 'friend' ? 'ตอบรับเป็นเพื่อน' : 'เพิ่มเข้าคลังของฉัน'}
            </button>
          )}
          {!user && !isAuthLoading && validToken && problem !== 'not_found' && (
            <Link className="button" data-variant="primary" to="/login" state={{ from: nextPath }}>
              เข้าสู่ระบบเพื่อรับ
            </Link>
          )}
          {user && (
            <Link className="button" to="/library">
              ไปคลังการ์ด
            </Link>
          )}
          {!user && problem && (
            <Link className="button" to="/login">
              ไปหน้าเข้าสู่ระบบ
            </Link>
          )}
        </div>
      </section>
      <Credit />
    </main>
  )
}
