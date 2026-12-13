import { describe, it, expect, afterEach, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import type { Anchor } from '../shared/anchor/useAnchor'
import { useCoveredTags } from './useCoveredTags'

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect
const at: Anchor = { left: 900, top: 100, width: 272, maxHeight: 600, place: 'right', pin: 20, reach: 0 }

function Probe({ anchor }: { anchor: Anchor | null }) {
  const card = useRef<HTMLDivElement>(null)
  useCoveredTags(anchor, card)
  return (
    <main className="ph-desk" data-testid="desk">
      <button type="button" className="fill-margin">Later · Phone</button>
      <button type="button" className="fill-margin">Later · Court</button>
      <div ref={card} data-testid="card" />
    </main>
  )
}

afterEach(() => { cleanup(); vi.restoreAllMocks() })

function setup() {
  const view = render(<Probe anchor={null} />)
  vi.spyOn(screen.getByTestId('card'), 'getBoundingClientRect').mockReturnValue(rect(900, 100, 272, 300))
  vi.spyOn(screen.getByRole('button', { name: 'Later · Phone' }), 'getBoundingClientRect').mockReturnValue(rect(880, 200, 120, 32))
  vi.spyOn(screen.getByRole('button', { name: 'Later · Court' }), 'getBoundingClientRect').mockReturnValue(rect(880, 500, 120, 32))
  return view
}

describe('useCoveredTags', () => {
  it('marks a margin tag under the open card as covered, and only that one', () => {
    const { rerender } = setup()
    rerender(<Probe anchor={at} />)
    expect(screen.getByRole('button', { name: 'Later · Phone' })).toHaveAttribute('data-covered')
    expect(screen.getByRole('button', { name: 'Later · Court' })).not.toHaveAttribute('data-covered')
  })

  it('measures again as the desk scrolls the paper under the card', () => {
    const { rerender } = setup()
    rerender(<Probe anchor={at} />)
    vi.spyOn(screen.getByRole('button', { name: 'Later · Phone' }), 'getBoundingClientRect').mockReturnValue(rect(880, 900, 120, 32))
    fireEvent.scroll(screen.getByTestId('desk'))
    expect(screen.getByRole('button', { name: 'Later · Phone' })).not.toHaveAttribute('data-covered')
  })

  it('shows the tag again once the card closes', () => {
    const { rerender } = setup()
    rerender(<Probe anchor={at} />)
    rerender(<Probe anchor={null} />)
    expect(screen.getByRole('button', { name: 'Later · Phone' })).not.toHaveAttribute('data-covered')
  })
})
