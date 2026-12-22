import { useState } from 'react'
import { Link } from 'react-router'
import { Icon, type IconName } from '../../components/Icon'
import { Bone, SkeletonRegion } from '../../components/Skeleton'
import { useProfile } from '../auth/useProfile'
import type { DeckSummary } from '../decks/decksApi'
import { useDeckList } from '../decks/useDecks'
import type { DueCount } from '../study/studyApi'
import { useDueCounts, useStudyStats } from '../study/useStudy'
import { ActivityMap } from './ActivityMap'
import type { DashboardData, RecentQuiz, WeakCard } from './dashboardApi'
import { encouragement, greeting, percent } from './dashboardMath'
import styles from './DashboardPage.module.css'
import { ForecastBars } from './ForecastBars'
import { GoalRing } from './GoalRing'
import { useDashboard } from './useDashboard'

const DEFAULT_GOAL = 20

const quizModes: Record<string, string> = {
  choice: 'เลือกตอบ',
  truefalse: 'ถูก / ผิด',
  typing: 'พิมพ์ตอบ',
  matching: 'จับคู่',
}

const quickLinks: { to: string; icon: IconName; label: string }[] = [
  { to: '/scan', icon: 'camera', label: 'สร้างจากรูป' },
  { to: '/quiz', icon: 'quiz', label: 'ทำแบบทดสอบ' },
  { to: '/library', icon: 'library', label: 'คลังการ์ด' },
  { to: '/friends', icon: 'people', label: 'เพื่อน' },
]

function DashboardSkeleton() {
  return (
    <SkeletonRegion label="กำลังโหลดแดชบอร์ด…" className={styles.grid}>
      <Bone height="230px" radius="var(--radius)" className={styles.hero} />
      <Bone height="230px" radius="var(--radius)" className={styles.goal} />
      <Bone height="96px" radius="var(--radius)" className={styles.tiles} />
      <Bone height="260px" radius="var(--radius)" className={styles.activity} />
      <Bone height="260px" radius="var(--radius)" className={styles.forecast} />
    </SkeletonRegion>
  )
}

type Step = { label: string; to: string; isDone: boolean }

function Checklist({ steps }: { steps: Step[] }) {
  const done = steps.filter((step) => step.isDone).length
  return (
    <section className={`card ${styles.checklist}`} aria-labelledby="start-title">
      <div className={styles.cardHead}>
        <h2 id="start-title">เริ่มต้นใช้งาน</h2>
        <p className={styles.readout}>
          ทำแล้ว <strong>{done}</strong>/{steps.length}
        </p>
      </div>
      <ol>
        {steps.map((step) => (
          <li key={step.label} data-done={step.isDone}>
            <span className={styles.tick} aria-hidden="true">
              {step.isDone && <Icon name="check" size={16} />}
            </span>
            {step.isDone ? (
              <span>
                {step.label}
                <span className="visually-hidden"> ทำแล้ว</span>
              </span>
            ) : (
              <Link to={step.to}>{step.label}</Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

function WeakCards({ cards }: { cards: WeakCard[] }) {
  const [openId, setOpenId] = useState<string | null>(null)
  return (
    <section className={`card ${styles.half}`} aria-labelledby="weak-title">
      <h2 id="weak-title">การ์ดที่พลาดบ่อย</h2>
      {cards.length === 0 ? (
        <p className={styles.muted}>ยังไม่มีใบที่พลาดซ้ำ ๆ ถ้ามีจะรวมไว้ให้ตรงนี้</p>
      ) : (
        <>
          <p className={styles.muted}>แตะเพื่อดูคำตอบ</p>
          <ul className={styles.rows}>
            {cards.map((card) => {
              const isOpen = openId === card.card_id
              return (
                <li key={card.card_id}>
                  <button
                    type="button"
                    className={styles.weak}
                    aria-expanded={isOpen}
                    onClick={() => setOpenId(isOpen ? null : card.card_id)}
                  >
                    <span className={styles.rowText}>
                      <strong>{card.front}</strong>
                      {isOpen && <span className={styles.answer}>{card.back}</span>}
                    </span>
                    <span className={styles.badge}>ลืม {card.lapses} ครั้ง</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}

function RecentQuizzes({ quizzes }: { quizzes: RecentQuiz[] }) {
  return (
    <section className={`card ${styles.half}`} aria-labelledby="quiz-title">
      <h2 id="quiz-title">แบบทดสอบล่าสุด</h2>
      {quizzes.length === 0 ? (
        <p className={styles.muted}>
          ยังไม่เคยทำแบบทดสอบ <Link to="/quiz">ลองทำดู</Link>
        </p>
      ) : (
        <ul className={styles.rows}>
          {quizzes.map((quiz) => (
            <li key={quiz.id} className={styles.row}>
              <span className={styles.rowText}>
                <Link to={`/quiz/${quiz.deck_id}`}>{quiz.deck_title}</Link>
                <span className={styles.muted}>
                  {quizModes[quiz.mode] ?? quiz.mode} ·{' '}
                  {new Date(quiz.taken_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}
                </span>
              </span>
              <span className={styles.score}>
                <strong>
                  {quiz.score}/{quiz.total}
                </strong>
                <span className={styles.meter} aria-hidden="true">
                  <i style={{ width: `${percent(quiz.score, quiz.total) ?? 0}%` }} />
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

type DueDeck = DeckSummary & { due: number; fresh: number }

function rankDecks(decks: DeckSummary[], counts: Map<string, DueCount> | undefined): DueDeck[] {
  return decks
    .map((deck) => ({
      ...deck,
      due: counts?.get(deck.id)?.due_count ?? 0,
      fresh: counts?.get(deck.id)?.new_count ?? 0,
    }))
    .filter((deck) => deck.due + deck.fresh > 0)
    .sort((a, b) => b.due - a.due || b.fresh - a.fresh)
}

function DueDecks({ decks }: { decks: DueDeck[] }) {
  return (
    <section className={`card ${styles.decks}`} aria-labelledby="decks-title">
      <div className={styles.cardHead}>
        <h2 id="decks-title">ชุดที่รอคุณอยู่</h2>
        <Link to="/library">ดูทั้งหมด</Link>
      </div>
      <ul className={styles.deckList}>
        {decks.slice(0, 4).map((deck, index) => (
          <li key={deck.id} className="stagger" style={{ '--i': index } as React.CSSProperties}>
            <Link to={`/study/${deck.id}`} className={styles.deckLink}>
              <span className={styles.deckMark} data-deck-color={deck.color} aria-hidden="true">
                {Array.from(deck.title)[0]}
              </span>
              <span className={styles.rowText}>
                <strong>{deck.title}</strong>
                <span className={styles.muted}>
                  {deck.due > 0 ? `ถึงรอบ ${deck.due}` : 'ไม่มีค้าง'} · ใหม่ {deck.fresh}
                </span>
              </span>
              <Icon name="arrowRight" size={18} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function DashboardContent({ data, decks }: { data: DashboardData; decks: DeckSummary[] }) {
  const { data: profile } = useProfile()
  const { data: stats } = useStudyStats()
  const { data: counts } = useDueCounts()
  const goal = profile?.daily_goal ?? DEFAULT_GOAL
  const done = data.activity.find((item) => item.day === data.today)?.count ?? 0
  const ranked = rankDecks(decks, counts)
  const due = ranked.reduce((sum, deck) => sum + deck.due, 0)
  const fresh = ranked.reduce((sum, deck) => sum + deck.fresh, 0)
  const streak = stats?.streak_days ?? 0
  const remembered = percent(data.recent_remembered, data.recent_total)
  const target = ranked[0]
  const isNewcomer = decks.length === 0 && !data.has_reviewed
  const steps: Step[] = [
    { label: 'สร้างชุดการ์ดชุดแรก', to: '/scan', isDone: decks.some((deck) => deck.role === 'owner') },
    { label: 'ทบทวนครั้งแรก', to: '/study', isDone: data.has_reviewed },
    { label: 'ลองทำแบบทดสอบ', to: '/quiz', isDone: data.quizzes.length > 0 },
    { label: 'แชร์ชุดการ์ดให้คนอื่น', to: '/library', isDone: data.has_shared },
  ]

  return (
    <div className={styles.grid}>
      <section className={styles.hero} data-newcomer={isNewcomer} aria-labelledby="due-title">
        {isNewcomer ? (
          <>
            <h2 id="due-title">ยินดีต้อนรับ</h2>
            <p className={styles.heroTitle}>เริ่มจากรูปโน้ตสักรูป</p>
            <p>ถ่ายหรือเลือกรูป แล้วระบบจะแยกหน้า–หลังเป็นการ์ดให้เอง</p>
          </>
        ) : (
          <>
            <h2 id="due-title">{due > 0 || fresh === 0 ? 'การ์ดที่ถึงรอบวันนี้' : 'การ์ดใหม่ที่รอเรียน'}</h2>
            <p className={styles.heroNumber}>
              <strong>{(due > 0 ? due : fresh).toLocaleString('th-TH')}</strong> ใบ
            </p>
            <p>{encouragement(done, goal, streak, due)}</p>
          </>
        )}
        <div className={styles.heroActions}>
          {target ? (
            <Link className={styles.heroButton} to={`/study/${target.id}`}>
              ทบทวน “{target.title}”
              <Icon name="arrowRight" size={18} />
            </Link>
          ) : (
            <Link className={styles.heroButton} to="/scan">
              สร้างชุดการ์ดจากรูป
              <Icon name="arrowRight" size={18} />
            </Link>
          )}
        </div>
        <span className={styles.heroCards} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </section>

      <GoalRing done={done} goal={goal} />

      <ul className={styles.tiles} aria-label="สรุป">
        <li className="card" data-tone="sun">
          <Icon name="flame" size={24} />
          <strong>{streak}</strong>
          <span>วันติดกัน</span>
        </li>
        <li className="card" data-tone="good">
          <Icon name="check" size={24} />
          <strong>{data.learned.toLocaleString('th-TH')}</strong>
          <span>ใบที่จำได้แล้ว</span>
        </li>
        <li className="card" data-tone="accent">
          <Icon name="sparkle" size={24} />
          <strong>{remembered === null ? '–' : `${remembered}%`}</strong>
          <span>ตอบได้ใน 30 วัน</span>
        </li>
      </ul>

      {steps.some((step) => !step.isDone) && <Checklist steps={steps} />}
      {ranked.length > 0 && <DueDecks decks={ranked} />}
      {!isNewcomer && (
        <>
          <ActivityMap activity={data.activity} today={data.today} goal={goal} />
          <ForecastBars forecast={data.forecast} />
          <WeakCards cards={data.weak_cards} />
          <RecentQuizzes quizzes={data.quizzes} />
        </>
      )}
    </div>
  )
}

export function DashboardPage() {
  const { data: profile } = useProfile()
  const dashboard = useDashboard()
  const deckList = useDeckList()
  const [now] = useState(() => new Date())
  const hasFailed = dashboard.isError || deckList.isError

  return (
    <section className={`container ${styles.page}`} aria-labelledby="dashboard-title">
      <div className={styles.head}>
        <div>
          <p className={styles.muted}>
            {now.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h1 id="dashboard-title">
            {greeting(now.getHours())}
            {profile && ` ${profile.display_name}`}
          </h1>
        </div>
        <nav aria-label="ทางลัด" className={styles.quick}>
          {quickLinks.map((item) => (
            <Link key={item.to} to={item.to}>
              <Icon name={item.icon} size={20} />
              {item.label}
            </Link>
          ))}
        </nav>
      </div>

      {hasFailed ? (
        <p role="alert" className={styles.error}>
          โหลดแดชบอร์ดไม่สำเร็จ{' '}
          <button
            type="button"
            className="button"
            onClick={() => {
              void dashboard.refetch()
              void deckList.refetch()
            }}
          >
            ลองใหม่
          </button>
        </p>
      ) : dashboard.data && deckList.data ? (
        <DashboardContent data={dashboard.data} decks={deckList.data} />
      ) : (
        <DashboardSkeleton />
      )}
    </section>
  )
}
