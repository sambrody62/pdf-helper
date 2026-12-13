import { describe, it, expect, afterEach, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { ZoomProvider, useZoomState } from '../ZoomContext'
import { useQuestionZoom } from './useZoom'

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect

function Probe({ name }: { name: string | null }) {
  const desk = useRef<HTMLElement>(null)
  useQuestionZoom(name, desk)
  const { zoom, manualZoom } = useZoomState()
  return (
    <main ref={desk} data-testid="desk">
      <div className="page-sheet" data-testid="sheet"><input data-field="first" aria-label="first" /></div>
      <output>{`${zoom.toFixed(2)} ${manualZoom.current ? 'manual' : 'fit'}`}</output>
    </main>
  )
}

function Start({ zoom }: { zoom: number }) {
  const { setZoom } = useZoomState()
  return <button type="button" onClick={() => setZoom(zoom)}>start</button>
}

function setup(width: number, reduce = true) {
  vi.stubGlobal('innerWidth', width)
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduce && q.includes('reduce'), media: q }))
  const view = render(<ZoomProvider><Start zoom={0.6} /><Probe name={null} /></ZoomProvider>)
  act(() => screen.getByRole('button', { name: 'start' }).click())
  vi.spyOn(screen.getByTestId('sheet'), 'getBoundingClientRect').mockReturnValue(rect(12, 70, 366, 474))
  vi.spyOn(screen.getByRole('textbox', { name: 'first' }), 'getBoundingClientRect').mockReturnValue(rect(40, 300, 73.2, 12))
  vi.spyOn(screen.getByTestId('desk'), 'getBoundingClientRect').mockReturnValue(rect(0, 50, 390, 794))
  const scrollTo = vi.fn()
  screen.getByTestId('desk').scrollTo = scrollTo
  const ask = (name: string | null) => view.rerender(<ZoomProvider><Start zoom={0.6} /><Probe name={name} /></ZoomProvider>)
  return { ask, scrollTo }
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers() })

describe('useQuestionZoom', () => {
  it('on a phone, zooms the paper to the box (1.5–2.4×) and keeps that size until the question closes', () => {
    const { ask } = setup(390)
    ask('first')
    // The box is a fifth of the page wide: 0.6 / 0.2 = 3, held to 2.4×.
    expect(screen.getByRole('status')).toHaveTextContent('1.44 manual')
    ask(null)
    expect(screen.getByRole('status')).toHaveTextContent('0.60 fit')
  })

  it('then scrolls the desk so the box sits 22% from the top, centred across', async () => {
    vi.useFakeTimers()
    const { ask, scrollTo } = setup(390)
    ask('first')
    act(() => { vi.advanceTimersByTime(1) })
    expect(scrollTo).toHaveBeenCalledWith({ left: 40 - (390 - 73.2) / 2, top: 300 - 50 - 794 * 0.22, behavior: 'auto' })
  })

  it('waits for the paper to settle before scrolling, unless she asked for less motion', () => {
    vi.useFakeTimers()
    const { ask, scrollTo } = setup(390, false)
    ask('first')
    act(() => { vi.advanceTimersByTime(300) })
    expect(scrollTo).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(100) })
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }))
  })

  it('on a wide screen, scrolls a box above the desk into view at once with less motion, keeping the size', () => {
    const { ask, scrollTo } = setup(1366)
    vi.spyOn(screen.getByRole('textbox', { name: 'first' }), 'getBoundingClientRect').mockReturnValue(rect(40, -700, 73.2, 12))
    ask('first')
    expect(scrollTo).toHaveBeenCalledWith({ top: -700 - 50 - 794 * 0.3, behavior: 'auto' })
    expect(screen.getByRole('status')).toHaveTextContent('0.60 fit')
  })

  it('on a wide screen, leaves a box already in view where it is', () => {
    const { ask, scrollTo } = setup(1366)
    ask('first')
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('leaves the size alone on a wide screen', () => {
    const { ask } = setup(1366)
    ask('first')
    expect(screen.getByRole('status')).toHaveTextContent('0.60 fit')
  })
})
