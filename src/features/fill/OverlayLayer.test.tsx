import { describe, it, expect, vi } from 'vitest'
import type { ReactNode } from 'react'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { makeState, renderWithDoc } from './testHarness'
import { OverlayLayer } from './OverlayLayer'
import { docReducer, type DocAction } from '../../shared/docReducer'
import type { Overlay, Rotation } from '../../shared/types'

vi.mock('../../shared/DocContext', async () => (await import('./testHarness')).docContextMock)

const SIZE = { width: 600, height: 800 }

function setup(make: (pageIds: string[]) => Overlay[], rotation: Rotation = 0, onPageClick = vi.fn()) {
  const base = makeState([], 2)
  const ids = base.doc!.pages.map(p => p.id)
  const turns: DocAction[] = Array.from({ length: rotation / 90 }, () => ({ type: 'rotatePage', pageId: ids[0] }))
  const adds: DocAction[] = make(ids).map(overlay => ({ type: 'addOverlay', overlay }))
  const state = [...turns, ...adds, { type: 'selectOverlay', id: null } as DocAction].reduce(docReducer, base)
  const page = state.doc!.pages[0]
  const r = renderWithDoc(<div onClick={onPageClick} onPointerDown={onPageClick}><OverlayLayer page={page} size={SIZE} /></div>, state)
  return { ...r, overlay: (id: string) => r.current().doc!.overlays.find(o => o.id === id) }
}

const check = (pageId: string, id = 'c1'): Overlay => ({ id, pageId, kind: 'check', box: { x: 0.1, y: 0.1, w: 0.03, h: 0.0225 } })
const sig = (pageId: string): Overlay => ({ id: 's1', pageId, kind: 'signature', dataUrl: 'data:image/png;base64,AA', box: { x: 0.2, y: 0.2, w: 0.3, h: 0.075 } })

function drag(el: Element, dx: number, dy: number) {
  fireEvent.pointerDown(el, { pointerId: 1, clientX: 100, clientY: 100, button: 0 })
  fireEvent.pointerMove(el, { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy })
  fireEvent.pointerUp(el, { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy })
}

describe('OverlayLayer', () => {
  it("draws this page's checkmarks and signatures only", () => {
    setup(([a, b]) => [check(a), sig(a), check(b, 'c2')])
    expect(screen.getAllByRole('img', { name: 'Checkmark' })).toHaveLength(1)
    expect(screen.getByRole('img', { name: 'Signature' })).toHaveAttribute('src', 'data:image/png;base64,AA')
  })

  it('places items in page pixels', () => {
    setup(([a]) => [sig(a)])
    const item = screen.getByRole('group', { name: 'Signature' })
    expect(item.style.left).toBe('120px')
    expect(item.style.top).toBe('160px')
    expect(item.style.width).toBe('180px')
    expect(item.style.height).toBe('60px')
  })

  it('selects an item when pressed, without the page seeing the click', async () => {
    const onPage = vi.fn()
    const { current } = setup(([a]) => [check(a)], 0, onPage)
    await userEvent.click(screen.getByRole('group', { name: 'Checkmark' }))
    expect(current().selectedOverlayId).toBe('c1')
    expect(onPage).not.toHaveBeenCalled()
  })

  it('deletes with the × button', async () => {
    const { current } = setup(([a]) => [check(a)])
    await userEvent.click(screen.getByRole('group', { name: 'Checkmark' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete this' }))
    expect(current().doc!.overlays).toEqual([])
  })

  it('deletes the picked item with the Delete key', async () => {
    const { current } = setup(([a]) => [check(a)])
    await userEvent.click(screen.getByRole('group', { name: 'Checkmark' }))
    await userEvent.keyboard('{Delete}')
    expect(current().doc!.overlays).toEqual([])
  })

  it('a checkmark can be picked and deleted with the keyboard alone', async () => {
    const { current } = setup(([a]) => [check(a)])
    await userEvent.tab()
    expect(current().selectedOverlayId).toBe('c1')
    await userEvent.keyboard('{Delete}')
    expect(current().doc!.overlays).toEqual([])
  })

  function justPlaced(extra: ReactNode = null) {
    const base = makeState([], 1)
    const state = docReducer(base, { type: 'addOverlay', overlay: check(base.doc!.pages[0].id) })
    return renderWithDoc(<>{extra}<OverlayLayer page={state.doc!.pages[0]} size={SIZE} /></>, state)
  }

  it('Backspace right after placing a mark (nothing focused) deletes it', () => {
    const { current } = justPlaced()
    fireEvent.keyDown(document.body, { key: 'Backspace' })
    expect(current().doc!.overlays).toEqual([])
  })

  it('Backspace inside a dialog, the sidebar or the toolbar never deletes the picked mark', async () => {
    const { current } = justPlaced(
      <>
        <div role="dialog" aria-modal="true" aria-label="Sign"><button type="button">No, keep it</button></div>
        <aside><button type="button">Turn page 1</button></aside>
        <header role="toolbar"><button type="button">Sign</button></header>
      </>,
    )
    for (const name of ['No, keep it', 'Turn page 1', 'Sign']) {
      screen.getByRole('button', { name }).focus()
      await userEvent.keyboard('{Backspace}')
      expect(current().doc!.overlays).toHaveLength(1)
    }
  })

  it('Delete typed in a box outside the page (a panel or menu) never deletes the picked mark', async () => {
    const { current } = justPlaced(<aside><input aria-label="Search your papers" /></aside>)
    await userEvent.click(screen.getByRole('textbox', { name: 'Search your papers' }))
    await userEvent.keyboard('ab{Delete}{Backspace}')
    expect(current().doc!.overlays).toHaveLength(1)
  })

  it('Backspace with nothing focused never deletes the mark while a dialog is open', () => {
    const { current } = justPlaced(<div role="dialog" aria-modal="true" aria-label="Check before saving" />)
    fireEvent.keyDown(document.body, { key: 'Backspace' })
    expect(current().doc!.overlays).toHaveLength(1)
  })

  it('drags to move', () => {
    const { overlay } = setup(([a]) => [sig(a)])
    drag(screen.getByRole('group', { name: 'Signature' }), 60, 80)
    expect(overlay('s1')!.box.x).toBeCloseTo(0.3)
    expect(overlay('s1')!.box.y).toBeCloseTo(0.3)
  })

  it('drags the right way on a turned page', () => {
    const { overlay } = setup(([a]) => [sig(a)], 90)
    // Turned clockwise: dragging down the screen moves right along the page.
    drag(screen.getByRole('group', { name: 'Signature' }), 0, 60)
    expect(overlay('s1')!.box.x).toBeCloseTo(0.3)
    expect(overlay('s1')!.box.y).toBeCloseTo(0.2)
  })

  it('resizes a signature from the corner and keeps its shape', async () => {
    const { overlay } = setup(([a]) => [sig(a)])
    await userEvent.click(screen.getByRole('group', { name: 'Signature' }))
    drag(screen.getByRole('button', { name: 'Make bigger or smaller' }), 60, 0)
    const b = overlay('s1')!.box
    expect(b.w).toBeCloseTo(0.4)
    expect(b.w / b.h).toBeCloseTo(0.3 / 0.075)
    expect(b.x).toBeCloseTo(0.2)
  })

  it('a mark near the right edge of the page keeps its buttons on the paper side', () => {
    setup(([a]) => [check(a), { id: 'c2', pageId: a, kind: 'check', box: { x: 0.93, y: 0.1, w: 0.03, h: 0.0225 } }])
    const [left, right] = screen.getAllByRole('group', { name: 'Checkmark' })
    expect(left).not.toHaveClass('is-edge')
    expect(right).toHaveClass('is-edge')
  })
})
