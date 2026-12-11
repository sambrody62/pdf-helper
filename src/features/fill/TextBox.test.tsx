import { describe, it, expect, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { makeState, renderWithDoc } from './testHarness'
import { OverlayLayer } from './OverlayLayer'
import { docReducer } from '../../shared/docReducer'
import type { TextOverlay } from '../../shared/types'

vi.mock('../../shared/DocContext', async () => (await import('./testHarness')).docContextMock)

const SIZE = { width: 600, height: 800 }

function setup(text: string, selected = true) {
  const base = makeState()
  const page = base.doc!.pages[0]
  const overlay: TextOverlay = { id: 't1', pageId: page.id, kind: 'text', text, fontSize: 0.02, box: { x: 0.1, y: 0.1, w: 0.1, h: 0.028 } }
  let state = docReducer(base, { type: 'addOverlay', overlay })
  if (!selected) state = docReducer(state, { type: 'selectOverlay', id: null })
  const r = renderWithDoc(<><OverlayLayer page={page} size={SIZE} /><button>Elsewhere</button></>, state)
  return { ...r, text: () => r.current().doc!.overlays[0] as TextOverlay | undefined }
}

describe('text boxes', () => {
  it('a new empty text box is ready for typing at once', () => {
    setup('')
    expect(screen.getByRole('textbox', { name: 'Your text' })).toHaveFocus()
  })

  it('typing saves the words and the box grows to fit', async () => {
    const { text } = setup('')
    await userEvent.keyboard('Hello there{Enter}Line two')
    expect(text()!.text).toBe('Hello there\nLine two')
    expect(text()!.box.w).toBeGreaterThan(0.1)
    expect(text()!.box.h).toBeCloseTo(2 * 0.02 * 1.4)
  })

  it('draws the words at a size that follows the page size', () => {
    setup('Hi')
    expect(screen.getByRole('textbox', { name: 'Your text' }).style.fontSize).toBe('16px')
  })

  it('removes a text box left empty', async () => {
    const { text } = setup('')
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(text()).toBeUndefined()
  })

  it('keeps a text box that has words when she clicks away', async () => {
    const { text } = setup('Hi')
    await userEvent.click(screen.getByRole('textbox', { name: 'Your text' }))
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(text()!.text).toBe('Hi')
  })

  it('a just-placed date does not grab the keyboard and stays when she clicks away', async () => {
    const { text } = setup('12/11/2026')
    expect(screen.getByRole('textbox', { name: 'Your text' })).not.toHaveFocus()
    await userEvent.click(screen.getByRole('textbox', { name: 'Your text' }))
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(text()!.text).toBe('12/11/2026')
  })

  it('A+ and A− change the letter size', async () => {
    const { text } = setup('Hi')
    await userEvent.click(screen.getByRole('button', { name: 'Bigger letters' }))
    expect(text()!.fontSize).toBeGreaterThan(0.02)
    await userEvent.click(screen.getByRole('button', { name: 'Smaller letters' }))
    await userEvent.click(screen.getByRole('button', { name: 'Smaller letters' }))
    expect(text()!.fontSize).toBeLessThan(0.02)
  })

  it('Backspace while typing deletes letters, not the box', async () => {
    const { text } = setup('Hi')
    await userEvent.click(screen.getByRole('textbox', { name: 'Your text' }))
    await userEvent.keyboard('{Backspace}')
    expect(text()!.text).toBe('H')
  })

  it('drags by the Move handle', () => {
    const { text } = setup('Hi')
    const grip = screen.getByRole('button', { name: 'Move' })
    fireEvent.pointerDown(grip, { pointerId: 1, clientX: 0, clientY: 0, button: 0 })
    fireEvent.pointerMove(grip, { pointerId: 1, clientX: 60, clientY: 0 })
    fireEvent.pointerUp(grip, { pointerId: 1 })
    expect(text()!.box.x).toBeCloseTo(0.2)
  })

  it('A+ on a new empty box keeps the box and the typing spot', async () => {
    const { text } = setup('')
    await userEvent.click(screen.getByRole('button', { name: 'Bigger letters' }))
    expect(text()!.fontSize).toBeGreaterThan(0.02)
    expect(screen.getByRole('textbox', { name: 'Your text' })).toHaveFocus()
    await userEvent.keyboard('Hi{Backspace}')
    expect(text()!.text).toBe('H')
  })

  it('pressing Move on a new empty box does not throw it away', async () => {
    const { text } = setup('')
    await userEvent.click(screen.getByRole('button', { name: 'Move' }))
    expect(text()).toBeDefined()
  })

  it('tabbing into a text box picks it, so A+ can be reached', async () => {
    setup('Hi', false)
    await userEvent.tab()
    expect(screen.getByRole('textbox', { name: 'Your text' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Bigger letters' })).toBeInTheDocument()
  })

  it('grows wider when the real letters are wider than the guess', async () => {
    const spy = vi.spyOn(HTMLTextAreaElement.prototype, 'scrollWidth', 'get').mockReturnValue(300)
    try {
      const { text } = setup('')
      await userEvent.keyboard('WWW')
      expect(text()!.box.w).toBeGreaterThanOrEqual(300 / SIZE.width)
    } finally {
      spy.mockRestore()
    }
  })

  it('hides the size buttons when the box is not picked', () => {
    setup('Hi', false)
    expect(screen.queryByRole('button', { name: 'Bigger letters' })).toBeNull()
  })
})
