import { render, screen } from '@testing-library/react'
import { DeckGridSkeleton, StudyCardSkeleton } from './Skeleton'

describe('skeletons', () => {
  it('announce loading once and hide the placeholder shapes from screen readers', () => {
    const { container } = render(<DeckGridSkeleton count={2} />)
    expect(screen.getByRole('status')).toHaveTextContent('กำลังโหลดชุดการ์ด…')
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    const bones = container.querySelectorAll('[aria-hidden="true"]')
    expect(bones.length).toBeGreaterThan(4)
  })

  it('can describe what is loading', () => {
    render(<StudyCardSkeleton />)
    expect(screen.getByText('กำลังโหลดการ์ด…')).toBeInTheDocument()
  })
})
