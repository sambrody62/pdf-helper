import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, fireEvent, createEvent, cleanup, act } from '@testing-library/react'
import type { Dispatch, ReactNode } from 'react'

const loadPdf = vi.fn()
vi.mock('../../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 600, height: 800 })),
}))

import { DocProvider } from '../../shared/DocContext'
import type { DocAction } from '../../shared/docReducer'
import type { DocState } from '../../shared/types'
import { DATE_DRAG_TYPE } from '../../shared/dateTool'
import { Desk, fakePdf, installFakeObserver, Opener } from './testHarness'
import { useEscapeLayer } from '../../shared/escape/EscapeContext'
import { renderWithEscape } from '../../shared/escape/testUtils'

function OpenWindow({ onEscape }: { onEscape: () => void }) {
  useEscapeLayer('dialog', true, onEscape)
  return null
}

let state: DocState
let dispatch: Dispatch<DocAction>
let page: HTMLElement

const onBlankTap = vi.fn()

async function setup(above: ReactNode = null) {
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakePdf(1)), destroy: vi.fn() }))
  renderWithEscape(
    <DocProvider>
      {above}
      <Opener pages={1} onState={(s, d) => { state = s; dispatch = d }} />
      <Desk onBlankTap={onBlankTap} renderLayers={() => (
        <>
          <button type="button">existing box</button>
          <input type="checkbox" aria-label="I agree" />
        </>
      )} />
    </DocProvider>,
  )
  page = await screen.findByRole('group', { name: 'Page 1' })
  const pic = screen.getByRole('img', { name: 'Picture of page 1' })
  vi.spyOn(pic.parentElement!, 'getBoundingClientRect').mockReturnValue(
    { left: 0, top: 0, width: 600, height: 800, right: 600, bottom: 800, x: 0, y: 0, toJSON: () => ({}) },
  )
  return pic
}

beforeEach(() => { installFakeObserver(); onBlankTap.mockReset() })
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers() })

describe('clicking a page', () => {
  it('places a checkmark where she clicks, then goes back to select', async () => {
    const sheet = await setup()
    act(() => dispatch({ type: 'setTool', tool: { kind: 'check' } }))
    expect(page).toHaveClass('is-placing')
    fireEvent.click(sheet, { clientX: 300, clientY: 400 })
    const [o] = state.doc!.overlays
    expect(o.kind).toBe('check')
    expect(o.pageId).toBe(state.doc!.pages[0].id)
    expect(o.box.x + o.box.w / 2).toBeCloseTo(0.5)
    expect(o.box.y + o.box.h / 2).toBeCloseTo(0.5)
    expect(state.tool).toEqual({ kind: 'select' })
    expect(page).not.toHaveClass('is-placing')
  })

  it('places today’s date where she clicks, as a change, then goes back to select', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 11, 9, 30))
    const sheet = await setup()
    act(() => dispatch({ type: 'setTool', tool: { kind: 'date' } }))
    fireEvent.click(sheet, { clientX: 120, clientY: 400 })
    const [o] = state.doc!.overlays
    expect(o.kind === 'text' && o.text).toBe('12/11/2026')
    expect(o.box.x).toBeCloseTo(0.2)
    expect(o.box.y + o.box.h / 2).toBeCloseTo(0.5)
    expect(state.tool).toEqual({ kind: 'select' })
    expect(state.dirty).toBe(true)
  })

  it('places in the unrotated frame on a turned page', async () => {
    const sheet = await setup()
    act(() => dispatch({ type: 'rotatePage', pageId: state.doc!.pages[0].id }))
    vi.spyOn(sheet.parentElement!, 'getBoundingClientRect').mockReturnValue(
      { left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) },
    )
    act(() => dispatch({ type: 'setTool', tool: { kind: 'check' } }))
    fireEvent.click(sheet, { clientX: 800 * 0.75, clientY: 600 * 0.25 }) // u=.75 v=.25 → x=.25 y=.25
    const { box } = state.doc!.overlays[0]
    expect(box.x + box.w / 2).toBeCloseTo(0.25)
    expect(box.y + box.h / 2).toBeCloseTo(0.25)
  })

  it('with a mark selected, the first tap on bare paper only clears the selection; the next one reports the spot', async () => {
    const sheet = await setup()
    act(() => dispatch({ type: 'addOverlay', overlay: { id: 'o1', pageId: state.doc!.pages[0].id, kind: 'check', box: { x: 0, y: 0, w: 0.1, h: 0.1 } } }))
    expect(state.selectedOverlayId).toBe('o1')
    fireEvent.click(screen.getByRole('button', { name: 'existing box' }))
    expect(state.selectedOverlayId).toBe('o1')
    fireEvent.click(sheet, { clientX: 10, clientY: 10 })
    expect(state.selectedOverlayId).toBeNull()
    expect(state.doc!.overlays).toHaveLength(1)
    expect(onBlankTap).not.toHaveBeenCalled()
    fireEvent.click(sheet, { clientX: 300, clientY: 200 })
    expect(onBlankTap).toHaveBeenCalledTimes(1)
  })

  it('a tap on bare paper in select mode reports the page and spot, and places nothing', async () => {
    const sheet = await setup()
    fireEvent.click(sheet, { clientX: 150, clientY: 600 })
    expect(onBlankTap).toHaveBeenCalledWith({ pageId: state.doc!.pages[0].id, x: 0.25, y: 0.75 })
    expect(state.doc!.overlays).toEqual([])
  })

  it('a tap on a box, or with a tool picked, does not report a blank tap', async () => {
    const sheet = await setup()
    fireEvent.click(screen.getByRole('button', { name: 'existing box' }))
    act(() => dispatch({ type: 'setTool', tool: { kind: 'check' } }))
    fireEvent.click(sheet, { clientX: 300, clientY: 400 })
    expect(onBlankTap).not.toHaveBeenCalled()
  })

  it('a tap on a real form box with a tool picked changes only the box, and keeps the tool', async () => {
    await setup()
    act(() => dispatch({ type: 'setTool', tool: { kind: 'check' } }))
    const box = screen.getByRole('checkbox', { name: 'I agree' })
    fireEvent.click(box, { clientX: 300, clientY: 400 })
    expect(box).toBeChecked()
    expect(state.doc!.overlays).toEqual([])
    expect(state.tool).toEqual({ kind: 'check' })
  })

  it('tells her what to do next for every tool, read aloud, with a Cancel button', async () => {
    await setup()
    const hint = screen.getByRole('status', { name: 'What to do next' })
    expect(hint).toBeEmptyDOMElement()
    const cases = [
      [{ kind: 'text' }, 'Now click the page where you want your words.'],
      [{ kind: 'check' }, 'Now click the page where the checkmark goes.'],
      [{ kind: 'date' }, 'Now click the page where the date goes.'],
      [{ kind: 'signature', dataUrl: 'data:,', aspect: 3 }, 'Now click the page where your signature goes.'],
    ] as const
    for (const [tool, words] of cases) {
      act(() => dispatch({ type: 'setTool', tool }))
      expect(hint).toHaveTextContent(words)
    }
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(state.tool).toEqual({ kind: 'select' })
    expect(hint).toBeEmptyDOMElement()
  })

  it('Esc puts the tool away', async () => {
    await setup()
    for (const kind of ['text', 'date'] as const) {
      act(() => dispatch({ type: 'setTool', tool: { kind } }))
      fireEvent.keyDown(document.body, { key: 'Escape' })
      expect(state.tool).toEqual({ kind: 'select' })
    }
  })

  it('Esc that puts the tool away goes no further', async () => {
    await setup()
    act(() => dispatch({ type: 'setTool', tool: { kind: 'check' } }))
    const elsewhere = vi.fn()
    window.addEventListener('keydown', elsewhere)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    window.removeEventListener('keydown', elsewhere)
    expect(state.tool).toEqual({ kind: 'select' })
    expect(elsewhere).not.toHaveBeenCalled()
  })

  it('Esc closes an open window first and leaves the tool picked', async () => {
    const closeWindow = vi.fn()
    await setup(<OpenWindow onEscape={closeWindow} />)
    act(() => dispatch({ type: 'setTool', tool: { kind: 'text' } }))
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(closeWindow).toHaveBeenCalled()
    expect(state.tool).toEqual({ kind: 'text' })
  })
})

/** A drag event at (x, y) carrying `types`; jsdom has no DragEvent, so set the spot by hand. */
function dragAt(kind: 'dragOver' | 'drop', el: Element, x: number, y: number, types: string[]) {
  const e = createEvent[kind](el, { dataTransfer: { types, dropEffect: 'none' } })
  Object.defineProperties(e, { clientX: { value: x }, clientY: { value: y } })
  fireEvent(el, e)
  return e
}

describe('dragging the Date button onto a page', () => {
  it('lets the date be dropped on the page, and puts today’s date where it lands', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 6, 4))
    const sheet = await setup()
    expect(dragAt('dragOver', sheet, 300, 200, [DATE_DRAG_TYPE]).defaultPrevented).toBe(true)
    expect(dragAt('drop', sheet, 300, 200, [DATE_DRAG_TYPE]).defaultPrevented).toBe(true)
    const [o] = state.doc!.overlays
    expect(o.kind === 'text' && o.text).toBe('07/04/2026')
    expect(o.box.x).toBeCloseTo(0.5)
    expect(o.box.y + o.box.h / 2).toBeCloseTo(0.25)
    expect(state.dirty).toBe(true)
  })

  it('drops in the unrotated frame on a turned page', async () => {
    const sheet = await setup()
    act(() => dispatch({ type: 'rotatePage', pageId: state.doc!.pages[0].id }))
    vi.spyOn(sheet.parentElement!, 'getBoundingClientRect').mockReturnValue(
      { left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) },
    )
    dragAt('drop', sheet, 800 * 0.75, 600 * 0.25, [DATE_DRAG_TYPE]) // u=.75 v=.25 → x=.25 y=.25
    const { box } = state.doc!.overlays[0]
    expect(box.x).toBeCloseTo(0.25)
    expect(box.y + box.h / 2).toBeCloseTo(0.25)
  })

  it('a drop on a real form box still puts the date on the page there', async () => {
    await setup()
    dragAt('drop', screen.getByRole('checkbox', { name: 'I agree' }), 300, 400, [DATE_DRAG_TYPE])
    expect(state.doc!.overlays).toHaveLength(1)
  })

  it('puts the Date tool away if it was picked, and leaves other tools alone', async () => {
    const sheet = await setup()
    act(() => dispatch({ type: 'setTool', tool: { kind: 'date' } }))
    dragAt('drop', sheet, 300, 400, [DATE_DRAG_TYPE])
    expect(state.tool).toEqual({ kind: 'select' })
    act(() => dispatch({ type: 'setTool', tool: { kind: 'check' } }))
    dragAt('drop', sheet, 300, 400, [DATE_DRAG_TYPE])
    expect(state.tool).toEqual({ kind: 'check' })
  })

  it('ignores anything else dragged over the page', async () => {
    const sheet = await setup()
    expect(dragAt('dragOver', sheet, 300, 400, ['text/plain']).defaultPrevented).toBe(false)
    dragAt('drop', sheet, 300, 400, ['text/plain'])
    expect(state.doc!.overlays).toEqual([])
  })
})
