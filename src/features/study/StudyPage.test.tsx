import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Rating } from 'ts-fsrs'
import { StudySession } from './StudySession'

const cards = [
  { id: 'a', front: 'ไมโทคอนเดรีย', back: 'สร้างพลังงาน ATP', position: 0 },
  { id: 'b', front: 'ไรโบโซม', back: 'สังเคราะห์โปรตีน', position: 1 },
]
const fixedNow = () => new Date('2026-12-20T14:00:00Z')

describe('StudySession', () => {
  it('flips the card and saves an easy rating before moving on', async () => {
    const onRate = vi.fn().mockResolvedValue(undefined)
    render(
      <StudySession title="ชีวะ" cards={cards} initialReviews={new Map()} onRate={onRate} now={fixedNow} />,
    )

    const easy = screen.getByRole('button', { name: /ง่ายมาก/ })
    expect(easy).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: /คำถาม: ไมโทคอนเดรีย/ }))
    expect(screen.getByText('สร้างพลังงาน ATP')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /ง่ายมาก/ }))
    await waitFor(() => expect(onRate).toHaveBeenCalledTimes(1))
    const [row, rating, isExisting] = onRate.mock.calls[0] as [{ card_id: string }, number, boolean]
    expect(row.card_id).toBe('a')
    expect(rating).toBe(Rating.Easy)
    expect(isExisting).toBe(false)
    expect(await screen.findByRole('button', { name: /คำถาม: ไรโบโซม/ })).toBeInTheDocument()
  })

  it('puts a forgotten card back at the end of the session', async () => {
    const onRate = vi.fn().mockResolvedValue(undefined)
    render(
      <StudySession
        title="ชีวะ"
        cards={cards.slice(0, 1)}
        initialReviews={new Map()}
        onRate={onRate}
        now={fixedNow}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /คำถาม/ }))
    fireEvent.click(screen.getByRole('button', { name: /ลืม/ }))
    await waitFor(() => expect(onRate).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('button', { name: /คำถาม: ไมโทคอนเดรีย/ })).toBeInTheDocument()
  })

  it('shows a message when rating fails and keeps the card', async () => {
    const onRate = vi.fn().mockRejectedValue(new Error('offline'))
    render(
      <StudySession title="ชีวะ" cards={cards} initialReviews={new Map()} onRate={onRate} now={fixedNow} />,
    )
    fireEvent.click(screen.getByRole('button', { name: /คำถาม/ }))
    fireEvent.click(screen.getByRole('button', { name: /จำได้/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('บันทึกผลไม่สำเร็จ')
    expect(screen.getByText('สร้างพลังงาน ATP')).toBeInTheDocument()
  })

  it('asks the back of the card when the deck is set to reverse', () => {
    render(
      <StudySession
        title="ชีวะ"
        cards={cards.slice(0, 1)}
        initialReviews={new Map()}
        onRate={vi.fn()}
        now={fixedNow}
        preferences={{
          newPerSession: 20,
          newOrder: 'ordered',
          direction: 'back',
          retention: 0.9,
          autoSpeak: false,
        }}
      />,
    )
    expect(screen.getByRole('button', { name: /คำถาม: สร้างพลังงาน ATP/ })).toBeInTheDocument()
  })
})
