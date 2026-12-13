import { describe, it, expect, afterEach, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { useAnchor } from './useAnchor'

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect

function stub(el: Element, r: () => DOMRect) { vi.spyOn(el, 'getBoundingClientRect').mockImplementation(r) }

let fieldTop = 300

function Probe({ name }: { name: string | null }) {
  const desk = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const anchor = useAnchor(name, { desk, stage, card })
  return (
    <main ref={desk} data-testid="desk">
      <div ref={stage} data-testid="stage">
        <div className="page-sheet" data-testid="sheet"><input data-field="first" aria-label="first" /></div>
        <div ref={card} data-testid="card" />
      </div>
      <output>{anchor ? `${anchor.place} ${anchor.left} ${anchor.top}` : 'none'}</output>
    </main>
  )
}

function setup(name: string | null) {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const view = render(<Probe name={null} />)
  stub(screen.getByTestId('desk'), () => rect(0, 67, 1366, 701))
  stub(screen.getByTestId('stage'), () => rect(0, 67, 1366, 2000))
  stub(screen.getByTestId('sheet'), () => rect(240, 120, 712, 920))
  stub(screen.getByRole('textbox', { name: 'first' }), () => rect(300, fieldTop, 200, 20))
  Object.defineProperty(screen.getByTestId('desk'), 'clientWidth', { value: 1366, configurable: true })
  view.rerender(<Probe name={name} />)
  return view
}

afterEach(() => { cleanup(); fieldTop = 300; vi.unstubAllGlobals() })

describe('useAnchor', () => {
  it('places the card in the right margin beside the box on the paper', () => {
    vi.stubGlobal('innerWidth', 1366)
    setup('first')
    expect(screen.getByRole('status')).toHaveTextContent(`right 966 ${300 - 22 - 67}`)
  })

  it('places nothing when no question is open', () => {
    setup(null)
    expect(screen.getByRole('status')).toHaveTextContent('none')
  })

  it('measures again when the desk scrolls', () => {
    vi.stubGlobal('innerWidth', 1366)
    setup('first')
    fieldTop = 400
    act(() => { fireEvent.scroll(screen.getByTestId('desk')) })
    expect(screen.getByRole('status')).toHaveTextContent(`right 966 ${400 - 22 - 67}`)
  })

  it('measures again once the zoom has settled', () => {
    vi.useFakeTimers()
    vi.stubGlobal('innerWidth', 1366)
    setup('first')
    fieldTop = 350
    act(() => { vi.advanceTimersByTime(400) })
    expect(screen.getByRole('status')).toHaveTextContent(`right 966 ${350 - 22 - 67}`)
    vi.useRealTimers()
  })
})
