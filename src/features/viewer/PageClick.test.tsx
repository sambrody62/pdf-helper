import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react'
import type { Dispatch } from 'react'

const loadPdf = vi.fn()
vi.mock('../../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 600, height: 800 })),
}))

import { DocProvider } from '../../shared/DocContext'
import type { DocAction } from '../../shared/docReducer'
import type { DocState } from '../../shared/types'
import { PageList } from './index'
import { fakePdf, installFakeObserver, Opener } from './testHarness'

let state: DocState
let dispatch: Dispatch<DocAction>
let page: HTMLElement

async function setup() {
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakePdf(1)), destroy: vi.fn() }))
  render(
    <DocProvider>
      <Opener pages={1} onState={(s, d) => { state = s; dispatch = d }} />
      <PageList renderLayers={() => (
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

beforeEach(() => { installFakeObserver() })
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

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

  it('clicking empty page in select mode clears the selection', async () => {
    const sheet = await setup()
    act(() => dispatch({ type: 'addOverlay', overlay: { id: 'o1', pageId: state.doc!.pages[0].id, kind: 'check', box: { x: 0, y: 0, w: 0.1, h: 0.1 } } }))
    expect(state.selectedOverlayId).toBe('o1')
    fireEvent.click(screen.getByRole('button', { name: 'existing box' }))
    expect(state.selectedOverlayId).toBe('o1')
    fireEvent.click(sheet, { clientX: 10, clientY: 10 })
    expect(state.selectedOverlayId).toBeNull()
    expect(state.doc!.overlays).toHaveLength(1)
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
    act(() => dispatch({ type: 'setTool', tool: { kind: 'text' } }))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(state.tool).toEqual({ kind: 'select' })
  })
})
