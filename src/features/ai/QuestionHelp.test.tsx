import { describe, it, expect, afterEach, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QuestionCard } from './QuestionCard'

const rect = (top: number, height: number) =>
  ({ left: 0, top, width: 390, height, right: 390, bottom: top + height, x: 0, y: top, toJSON: () => ({}) }) as DOMRect

/** A card with help in the desk, with the live message above the dock. */
function setup(width: number, cardTop: number, cardHeight: number) {
  vi.stubGlobal('innerWidth', width)
  vi.stubGlobal('innerHeight', 844)
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q }))
  const { container } = render(
    <>
      <main className="ph-desk">
        <div className="ph-ask"><QuestionCard title="County?" help="Where you live." onLeave={() => {}} onClose={() => {}}>{null}</QuestionCard></div>
      </main>
      <div className="ph-message">Message</div>
      <div className="ph-controls">dock</div>
    </>,
  )
  const desk = container.querySelector<HTMLElement>('.ph-desk')!
  const card = container.querySelector<HTMLElement>('.ph-ask')!
  vi.spyOn(desk, 'getBoundingClientRect').mockReturnValue(rect(50, 794))
  vi.spyOn(card, 'getBoundingClientRect').mockReturnValue(rect(cardTop, cardHeight))
  vi.spyOn(container.querySelector('.ph-message')!, 'getBoundingClientRect').mockReturnValue(rect(740, 38))
  vi.spyOn(container.querySelector('.ph-controls')!, 'getBoundingClientRect').mockReturnValue(rect(784, 60))
  const scrollBy = vi.fn()
  desk.scrollBy = scrollBy
  const scrollIntoView = vi.fn()
  card.scrollIntoView = scrollIntoView
  return { scrollBy, scrollIntoView }
}

const openHelp = () => userEvent.click(screen.getByRole('button', { name: 'What does this mean?' }))

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('opening help on the card', () => {
  it('on a wide screen leaves the paper where it is', async () => {
    const { scrollBy, scrollIntoView } = setup(1366, 300, 600)
    await openHelp()
    expect(scrollBy).not.toHaveBeenCalled()
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('on a phone scrolls so the grown card ends above the live message', async () => {
    const { scrollBy } = setup(390, 400, 500)
    await openHelp()
    // The card ends at 900; the message starts at 740, less an 8 px gap.
    expect(scrollBy).toHaveBeenCalledWith({ top: 900 - 732, behavior: 'auto' })
  })

  it('on a phone never scrolls the top of a tall card out of view', async () => {
    const { scrollBy } = setup(390, 200, 900)
    await openHelp()
    expect(scrollBy).toHaveBeenCalledWith({ top: 200 - 58, behavior: 'auto' })
  })

  it('on a phone leaves a card that already fits', async () => {
    const { scrollBy } = setup(390, 200, 300)
    await openHelp()
    expect(scrollBy).not.toHaveBeenCalled()
  })
})
