import { useEffect, useId, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Icon } from '../../components/Icon'
import { ACCEPTED_IMAGE_TYPES, splitAcceptedImages } from '../../lib/image'
import { firstIssue } from '../auth/authSchemas'
import { newDeckSchema } from '../decks/deckSchemas'
import { useDeckMutations } from '../decks/useDecks'
import { recognizeImage, type OcrProgress } from './ocr'
import { prepareImage } from './prepareImage'
import styles from './ScanPage.module.css'
import { splitLinesIntoCards, type DraftCard, type SplitMode, type SplitSummary } from './splitCards'
import { describeSaveError } from '../../lib/dbErrors'

type Picked = { key: string; file: File; url: string }

type ReadingState = { index: number; total: number; progress: OcrProgress } | null

const splitModes: { value: SplitMode; label: string }[] = [
  { value: 'auto', label: 'อัตโนมัติ (แนะนำ)' },
  { value: 'separator', label: 'เครื่องหมาย – : =' },
  { value: 'pairs', label: 'บรรทัดคู่ (หน้า / หลัง)' },
]

function suggestTitle(text: string, skipped: string[]) {
  const firstLine = text.split('\n')[0]?.trim() ?? ''
  if (firstLine && skipped.includes(firstLine)) return firstLine.slice(0, 80)
  return `ชุดการ์ด ${new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}`
}

export function ScanPage() {
  const inputId = useId()
  const navigate = useNavigate()
  const { createDeck } = useDeckMutations()

  const [picked, setPicked] = useState<Picked[]>([])
  const [problems, setProblems] = useState<string[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [reading, setReading] = useState<ReadingState>(null)
  const [text, setText] = useState('')
  const [confidence, setConfidence] = useState<number | null>(null)
  const [unclearWords, setUnclearWords] = useState<string[]>([])
  const [splitMode, setSplitMode] = useState<SplitMode>('auto')
  const [cards, setCards] = useState<DraftCard[]>([])
  const [skipped, setSkipped] = useState<string[]>([])
  const [summary, setSummary] = useState<SplitSummary | null>(null)
  const [isHandEdited, setIsHandEdited] = useState(false)
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [saveError, setSaveError] = useState('')

  useEffect(() => () => picked.forEach((item) => URL.revokeObjectURL(item.url)), [picked])

  function takeFiles(fileList: FileList | null) {
    if (!fileList) return
    const { accepted, problems: found } = splitAcceptedImages(Array.from(fileList))
    setProblems(found)
    setPicked(
      (accepted as File[]).map((file, index) => ({
        key: `${file.name}-${file.size}-${index}`,
        file,
        url: URL.createObjectURL(file),
      })),
    )
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setIsDragging(false)
    takeFiles(event.dataTransfer.files)
  }

  function splitNow(sourceText: string, mode: SplitMode) {
    const result = splitLinesIntoCards(sourceText, mode)
    setCards(result.cards)
    setSkipped(result.skipped)
    setSummary(result.summary)
    setIsHandEdited(false)
    return result
  }

  function changeText(value: string) {
    setText(value)
    if (!isHandEdited) splitNow(value, splitMode)
  }

  function editCards(change: (current: DraftCard[]) => DraftCard[]) {
    setIsHandEdited(true)
    setCards(change)
  }

  async function readImages() {
    const pages: string[] = []
    const confidences: number[] = []
    const unclear = new Set<string>()
    const found: string[] = []

    for (const [index, item] of picked.entries()) {
      try {
        setReading({ index, total: picked.length, progress: { stage: 'กำลังเตรียมรูป', ratio: 0 } })
        const prepared = await prepareImage(item.file)
        const result = await recognizeImage(prepared, (progress) =>
          setReading({ index, total: picked.length, progress }),
        )
        pages.push(result.text)
        confidences.push(result.confidence)
        result.unclearWords.forEach((word) => unclear.add(word))
      } catch (error) {
        found.push(
          error instanceof Error && error.message.includes(':')
            ? error.message
            : `${item.file.name}: อ่านรูปนี้ไม่สำเร็จ`,
        )
      }
    }

    setReading(null)
    setProblems(found)
    const combined = pages.filter(Boolean).join('\n\n')
    setText(combined)
    setConfidence(
      confidences.length ? Math.round(confidences.reduce((a, b) => a + b, 0) / confidences.length) : null,
    )
    setUnclearWords(Array.from(unclear).slice(0, 12))
    const result = splitNow(combined, splitMode)
    if (!title && combined) setTitle(suggestTitle(combined, result.skipped))
  }

  function changeMode(event: ChangeEvent<HTMLInputElement>) {
    const mode = event.target.value as SplitMode
    setSplitMode(mode)
    splitNow(text, mode)
  }

  function updateCard(index: number, side: 'front' | 'back', value: string) {
    editCards((current) => current.map((card, i) => (i === index ? { ...card, [side]: value } : card)))
  }

  function removeCard(index: number) {
    editCards((current) => current.filter((_, i) => i !== index))
  }

  function swapCard(index: number) {
    editCards((current) =>
      current.map((card, i) => (i === index ? { front: card.back, back: card.front } : card)),
    )
  }

  function confirmCard(index: number) {
    editCards((current) =>
      current.map((card, i) => (i === index ? { front: card.front, back: card.back } : card)),
    )
  }

  function swapSides() {
    editCards((current) => current.map((card) => ({ front: card.back, back: card.front })))
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaveError('')
    const parsed = newDeckSchema.safeParse({ title, subject, cards })
    if (!parsed.success) return setSaveError(firstIssue(parsed.error))
    try {
      const deckId = await createDeck.mutateAsync(parsed.data)
      navigate(`/decks/${deckId}?new=1`)
    } catch (error) {
      setSaveError(describeSaveError(error, 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'))
    }
  }

  const unsureCount = cards.filter((card) => card.unsure).length
  const isReading = reading !== null
  const readingPercent = reading ? Math.round(reading.progress.ratio * 100) : 0

  return (
    <section className="container" aria-labelledby="scan-title">
      <div className={styles.head}>
        <h1 id="scan-title">สร้างแฟลชการ์ดจากรูป</h1>
        <p className={styles.lead}>ถ่ายรูปชีทหรือสไลด์ แล้วให้ระบบอ่านข้อความ หรือพิมพ์ / วางข้อความเองในช่องตรงกลางก็ได้</p>
      </div>

      <div className={styles.columns}>
        <div className={`card ${styles.panel}`}>
          <h2>1. รูปต้นฉบับ</h2>
          <label
            htmlFor={inputId}
            className={styles.dropzone}
            data-dragging={isDragging}
            onDragOver={(event) => {
              event.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <Icon name="upload" size={36} />
            <span>ลากรูปมาวาง หรือคลิกเพื่อเลือกไฟล์ / ถ่ายรูป</span>
            <span className={styles.small}>JPG, PNG, WebP · ไม่เกิน 10 MB · สูงสุด 10 รูป</span>
          </label>
          <input
            id={inputId}
            className="visually-hidden"
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            multiple
            onChange={(event) => takeFiles(event.target.files)}
          />
          {problems.length > 0 && (
            <ul role="alert" className={styles.problems}>
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          )}
          {picked.length > 0 && (
            <>
              <ul className={styles.thumbs} aria-label="รูปที่เลือก">
                {picked.map((item) => (
                  <li key={item.key}>
                    <img src={item.url} alt={item.file.name} />
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="button"
                data-variant="primary"
                disabled={isReading}
                onClick={() => void readImages()}
              >
                {isReading ? 'กำลังอ่าน…' : `อ่านข้อความจาก ${picked.length} รูป`}
              </button>
            </>
          )}
          {reading && (
            <div role="status" className={styles.progressBox}>
              <span>
                รูปที่ {reading.index + 1}/{reading.total} · {reading.progress.stage} {readingPercent}%
              </span>
              <progress max={100} value={readingPercent} className={styles.progress} />
              <span className={styles.small}>ครั้งแรกต้องโหลดตัวอ่านภาษาไทยก่อน อาจใช้เวลาสักครู่</span>
            </div>
          )}
          <p className={styles.small}>รูปถูกอ่านในเครื่องของคุณเท่านั้น ไม่ได้อัปโหลดขึ้นเซิร์ฟเวอร์</p>
        </div>

        <div className={`card ${styles.panel}`}>
          <div className={styles.panelHead}>
            <h2>2. ข้อความ</h2>
            {confidence !== null && (
              <span className={styles.badge} data-good={confidence >= 80}>
                ความมั่นใจ {confidence}%
              </span>
            )}
          </div>
          <label className="field">
            ตรวจ แก้ หรือวางข้อความได้ที่นี่ การ์ดจะขึ้นให้ทันที
            <textarea
              className={`input ${styles.textarea}`}
              value={text}
              onChange={(event) => changeText(event.target.value)}
              placeholder={'ไมโทคอนเดรีย – สร้างพลังงาน ATP\napple แอปเปิล\nออสโมซิส คือ การแพร่ของน้ำ'}
              rows={12}
            />
          </label>
          {unclearWords.length > 0 && (
            <div className={styles.unclear} role="note">
              <strong>คำที่อ่านไม่ชัด ลองตรวจดู:</strong>
              <ul>
                {unclearWords.map((word) => (
                  <li key={word}>{word}</li>
                ))}
              </ul>
            </div>
          )}
          <fieldset className={styles.modes}>
            <legend>แยกหน้า–หลังการ์ดด้วย</legend>
            {splitModes.map((mode) => (
              <label key={mode.value} data-checked={splitMode === mode.value}>
                <input
                  type="radio"
                  name="mode"
                  value={mode.value}
                  checked={splitMode === mode.value}
                  onChange={changeMode}
                />
                {mode.label}
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            className="button"
            onClick={() => splitNow(text, splitMode)}
            disabled={!text.trim()}
          >
            {isHandEdited ? 'แยกใหม่ (ทับที่แก้ไว้)' : 'แยกเป็นการ์ดใหม่'}
          </button>
        </div>

        <form className={`card ${styles.panel}`} onSubmit={(event) => void save(event)} noValidate>
          <div className={styles.panelHead}>
            <h2>
              3. การ์ดที่ได้ <span className={styles.count}>({cards.length})</span>
            </h2>
            <button type="button" className="button" onClick={swapSides} disabled={cards.length === 0}>
              สลับทั้งชุด
            </button>
          </div>

          {summary && cards.length > 0 && (
            <div className={styles.summary} data-guess={summary.isGuess} role="status">
              <Icon name={summary.isGuess ? 'eye' : 'sparkle'} size={20} />
              <p>
                <strong>{summary.isGuess ? 'ยังไม่แน่ใจ ช่วยดูให้หน่อย' : `ด้านหน้า = ${summary.front}`}</strong>
                <span>
                  {summary.layout}
                  {summary.flipped > 0 && ` · สลับข้างให้แล้ว ${summary.flipped} ใบ`}
                  {!summary.isGuess && unsureCount > 0 && ` · มี ${unsureCount} ใบที่ควรเช็ก`}
                </span>
              </p>
            </div>
          )}
          <label className="field">
            ชื่อชุดการ์ด
            <input
              className="input"
              value={title}
              maxLength={120}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label className="field">
            วิชา (ไม่ใส่ก็ได้)
            <input
              className="input"
              value={subject}
              maxLength={40}
              onChange={(event) => setSubject(event.target.value)}
            />
          </label>

          {skipped.length > 0 && (
            <p className={styles.small}>
              ไม่ได้ใส่เป็นการ์ด {skipped.length} บรรทัด เช่น “{skipped[0]}”
            </p>
          )}

          <ol className={styles.cardList}>
            {cards.map((card, index) => (
              <li key={index} className={styles.cardItem} data-unsure={card.unsure ?? false}>
                <div className={styles.cardTop}>
                  <span className={styles.cardNumber} aria-hidden="true">
                    {index + 1}
                  </span>
                  {card.unsure && (
                    <>
                      <span className={styles.flag}>ลองเช็ก</span>
                      <button type="button" className={styles.check} onClick={() => confirmCard(index)}>
                        ถูกแล้ว<span className="visually-hidden">การ์ดที่ {index + 1}</span>
                      </button>
                    </>
                  )}
                  <button type="button" className={styles.swap} onClick={() => swapCard(index)}>
                    <Icon name="swap" size={18} />
                    สลับ<span className="visually-hidden">หน้า–หลังการ์ดที่ {index + 1}</span>
                  </button>
                  <button
                    type="button"
                    className={styles.remove}
                    aria-label={`ลบการ์ดที่ ${index + 1}`}
                    onClick={() => removeCard(index)}
                  >
                    ×
                  </button>
                </div>
                <label className={styles.side} data-side="front">
                  <span>
                    หน้า<span className="visually-hidden">การ์ดที่ {index + 1}</span>
                  </span>
                  <input
                    className={`input ${styles.front}`}
                    value={card.front}
                    maxLength={1000}
                    onChange={(event) => updateCard(index, 'front', event.target.value)}
                  />
                </label>
                <label className={styles.side} data-side="back">
                  <span>
                    หลัง<span className="visually-hidden">การ์ดที่ {index + 1}</span>
                  </span>
                  <input
                    className="input"
                    value={card.back}
                    maxLength={1000}
                    onChange={(event) => updateCard(index, 'back', event.target.value)}
                  />
                </label>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="button"
            onClick={() => editCards((current) => [...current, { front: '', back: '' }])}
          >
            + เพิ่มการ์ดเอง
          </button>
          <button type="submit" className="button" data-variant="primary" disabled={createDeck.isPending}>
            {createDeck.isPending ? 'กำลังบันทึก…' : 'บันทึกชุดการ์ด'}
          </button>
          {saveError && (
            <p role="alert" className={styles.problems}>
              {saveError}
            </p>
          )}
        </form>
      </div>
    </section>
  )
}
