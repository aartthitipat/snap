import type { CSSProperties, ReactNode } from 'react'
import styles from './Skeleton.module.css'

type BoneProps = {
  width?: string
  height?: string
  radius?: string
  className?: string
}

export function Bone({ width = '100%', height = '1em', radius, className }: BoneProps) {
  return (
    <span
      className={`${styles.bone} ${className ?? ''}`}
      style={{ width, height, borderRadius: radius } as CSSProperties}
      aria-hidden="true"
    />
  )
}

export function SkeletonRegion({
  label = 'กำลังโหลด…',
  className,
  children,
}: {
  label?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div role="status" aria-busy="true" className={`${styles.region} ${className ?? ''}`}>
      <span className="visually-hidden">{label}</span>
      {children}
    </div>
  )
}

export function DeckGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <SkeletonRegion label="กำลังโหลดชุดการ์ด…" className={styles.grid}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={`card ${styles.deckCard}`}>
          <Bone height="84px" radius="var(--radius) var(--radius) 0 0" className={styles.cover} />
          <Bone width="70%" height="20px" />
          <Bone width="40%" height="14px" />
          <div className={styles.split}>
            <Bone height="44px" radius="var(--radius-control)" />
            <Bone height="44px" radius="var(--radius-control)" />
          </div>
        </div>
      ))}
    </SkeletonRegion>
  )
}

export function ListSkeleton({ rows = 4, label }: { rows?: number; label?: string }) {
  return (
    <SkeletonRegion label={label} className={styles.list}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={styles.listRow}>
          <Bone width="40px" height="40px" radius="12px" />
          <div className={styles.lines}>
            <Bone width={`${60 - index * 7}%`} height="16px" />
            <Bone width={`${40 - index * 4}%`} height="12px" />
          </div>
          <Bone width="96px" height="40px" radius="var(--radius-control)" />
        </div>
      ))}
    </SkeletonRegion>
  )
}

export function DeckPageSkeleton() {
  return (
    <SkeletonRegion label="กำลังโหลดชุดการ์ด…" className={`container ${styles.page}`}>
      <div className={styles.hero}>
        <Bone width="120px" height="14px" />
        <Bone width="55%" height="36px" />
        <Bone width="40%" height="14px" />
        <div className={styles.row}>
          <Bone width="96px" height="44px" radius="var(--radius-control)" />
          <Bone width="120px" height="44px" radius="var(--radius-control)" />
          <Bone width="88px" height="44px" radius="var(--radius-control)" />
        </div>
      </div>
      <ListSkeleton rows={4} />
    </SkeletonRegion>
  )
}

export function StudyCardSkeleton() {
  return (
    <SkeletonRegion label="กำลังโหลดการ์ด…" className={styles.study}>
      <Bone width="100%" height="10px" radius="999px" />
      <div className={styles.studyCard}>
        <Bone width="70px" height="22px" radius="999px" className={styles.chip} />
        <Bone width="50%" height="40px" />
        <Bone width="35%" height="14px" />
      </div>
      <div className={styles.ratings}>
        {Array.from({ length: 4 }, (_, index) => (
          <Bone key={index} height="60px" radius="14px" />
        ))}
      </div>
    </SkeletonRegion>
  )
}

export function FormSkeleton({ sections = 2 }: { sections?: number }) {
  return (
    <SkeletonRegion className={styles.forms}>
      {Array.from({ length: sections }, (_, index) => (
        <div key={index} className={`card ${styles.form}`}>
          <Bone width="35%" height="24px" />
          <div className={styles.split}>
            <Bone height="48px" radius="12px" />
            <Bone height="48px" radius="12px" />
          </div>
          <Bone height="84px" radius="12px" />
          <Bone height="44px" radius="var(--radius-control)" />
        </div>
      ))}
    </SkeletonRegion>
  )
}

export function AppShellSkeleton() {
  return (
    <SkeletonRegion label="กำลังตรวจสอบการเข้าสู่ระบบ…">
      <div className={styles.shellHeader}>
        <div className={`container ${styles.shellInner}`}>
          <Bone width="120px" height="32px" radius="10px" />
          <div className={styles.shellNav}>
            {Array.from({ length: 4 }, (_, index) => (
              <Bone key={index} width="84px" height="20px" />
            ))}
          </div>
          <Bone width="44px" height="44px" radius="50%" />
        </div>
      </div>
      <div className={`container ${styles.heading}`}>
        <Bone width="30%" height="36px" />
        <Bone width="45%" height="16px" />
      </div>
      <div className="container">
        <DeckGridSkeleton />
      </div>
    </SkeletonRegion>
  )
}
