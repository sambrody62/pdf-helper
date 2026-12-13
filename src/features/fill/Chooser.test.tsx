import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { makeState, renderWithDoc } from './testHarness'
import { Chooser } from './Chooser'
import { docReducer } from '../../shared/docReducer'
import { escapeFromBody, WithEscape } from '../../shared/escape/testUtils'
import { useEscapeLayer } from '../../shared/escape/EscapeContext'
import type { FormField, Rotation } from '../../shared/types'

vi.mock('../../shared/DocContext', async () => (await import('./testHarness')).docContextMock)
const fields: { now: FormField[] | null } = { now: null }
vi.mock('../../shared/useFormFields', () => ({ useFormFields: () => fields.now, useSignLines: () => [] }))

const SIZE = { width: 600, height: 800 }

function OpenPanel({ onEscape }: { onEscape: () => void }) {
  useEscapeLayer('panel', true, onEscape)
  return null
}

function setup(x: number, y: number, { rotation = 0 as Rotation, panel = vi.fn() } = {}) {
  let state = makeState()
  for (let r = 0; r < rotation; r += 90) state = docReducer(state, { type: 'rotatePage', pageId: state.doc!.pages[0].id })
  const page = state.doc!.pages[0]
  const onClose = vi.fn()
  const r = renderWithDoc(
    <WithEscape>
      <OpenPanel onEscape={panel} />
      <Chooser spot={{ pageId: page.id, x, y }} page={page} size={SIZE} onClose={onClose} />
    </WithEscape>,
    state,
  )
  return { ...r, onClose, panel, chooser: () => screen.getByRole('group', { name: 'Add to the paper' }) }
}

beforeEach(() => { fields.now = null })
afterEach(() => { vi.useRealTimers() })

describe('Chooser', () => {
  it('sits at the spot she tapped and offers Add text, Checkmark and Date, with Add text ready for the keyboard', () => {
    const { chooser } = setup(0.25, 0.5)
    expect(chooser()).toHaveStyle({ left: '150px', top: '400px' })
    expect(screen.getByRole('button', { name: 'Add text' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Checkmark' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Date' })).toBeInTheDocument()
  })

  it('puts Add text in focus without scrolling the paper (the browser would scroll it into view before it flips)', () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    setup(0.25, 0.95)
    expect(screen.getByRole('button', { name: 'Add text' })).toHaveFocus()
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(focus.mock.calls.every(([o]) => o?.preventScroll)).toBe(true)
    focus.mockRestore()
  })

  it('Add text places an empty text mark there, selected so she can type, and closes', async () => {
    const { current, onClose } = setup(0.25, 0.5)
    await userEvent.click(screen.getByRole('button', { name: 'Add text' }))
    const [o] = current().doc!.overlays
    expect(o.kind === 'text' && o.text).toBe('')
    expect(o.box.x).toBeCloseTo(0.25)
    expect(current().selectedOverlayId).toBe(o.id)
    expect(onClose).toHaveBeenCalled()
  })

  it('Checkmark places a checkmark centred on the spot', async () => {
    const { current } = setup(0.25, 0.5)
    await userEvent.click(screen.getByRole('button', { name: 'Checkmark' }))
    const [o] = current().doc!.overlays
    expect(o.kind).toBe('check')
    expect(o.box.x + o.box.w / 2).toBeCloseTo(0.25)
    expect(o.box.y + o.box.h / 2).toBeCloseTo(0.5)
  })

  it('Date places today’s date, and the document has changes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 12, 9))
    const { current } = setup(0.25, 0.5)
    await userEvent.click(screen.getByRole('button', { name: 'Date' }))
    const [o] = current().doc!.overlays
    expect(o.kind === 'text' && o.text).toBe('12/12/2026')
    expect(current().dirty).toBe(true)
  })

  it('text on a blank line takes the line’s letter size', async () => {
    const page = makeState().doc!.pages[0]
    fields.now = [{ name: 'blank:p0:1@1000,5000,5000,260', type: 'text', source: page.source, box: { x: 0.1, y: 0.5, w: 0.5, h: 0.026 }, label: 'Name' }]
    const { current } = setup(0.3, 0.51)
    await userEvent.click(screen.getByRole('button', { name: 'Add text' }))
    const [o] = current().doc!.overlays
    expect(o.kind === 'text' && o.fontSize).toBeCloseTo(0.02, 4)
  })

  it('Escape closes only the chooser, even with a panel open behind it', () => {
    const { onClose, panel } = setup(0.25, 0.5)
    escapeFromBody()
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(panel).not.toHaveBeenCalled()
  })

  it('opens to the right and below, and flips left near the right edge and up near the bottom', () => {
    const { chooser, unmount } = setup(0.3, 0.3)
    expect(chooser().dataset.flip).toBe('')
    unmount()
    expect(setup(0.7, 0.9).chooser().dataset.flip).toBe('left up')
  })

  it('flips up when it would open under the dock, and left when it would run off the screen', () => {
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      { left: 900, top: 700, right: window.innerWidth + 20, bottom: window.innerHeight - 40, width: 300, height: 52, x: 900, y: 700, toJSON: () => ({}) },
    )
    expect(setup(0.3, 0.3).chooser().dataset.flip).toBe('left up')
    rect.mockRestore()
  })

  it('flips by where the spot shows on a turned page', () => {
    // Turned a quarter: the spot x .3, y .1 shows near the right edge (1 − .1) and high up (.3).
    expect(setup(0.3, 0.1, { rotation: 90 }).chooser().dataset.flip).toBe('left')
  })
})
