import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
vi.mock('../features/signatures/signatureDb', () => import('../features/signatures/memoryDb.testutil'))

import { fakeFormPdf, live, openFromStart, pickFromMenu } from './testHarness'

beforeEach(() => {
  localStorage.clear()
  Element.prototype.scrollIntoView = vi.fn()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1)), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

/** The first page's sheet, measured as 612 × 792 at the top-left of the screen. */
async function sheet() {
  const pic = await screen.findByRole('img', { name: 'Picture of page 1' })
  const el = pic.parentElement!
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(
    { left: 0, top: 0, width: 612, height: 792, right: 612, bottom: 792, x: 0, y: 0, toJSON: () => ({}) },
  )
  return el
}

const chooser = () => screen.queryByRole('group', { name: 'Add to the paper' })

describe('tapping blank paper', () => {
  it('opens the chooser there; Add text places a text mark she can type in', async () => {
    const user = await openFromStart()
    fireEvent.click(await sheet(), { clientX: 153, clientY: 396 })
    expect(chooser()).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add text' }))
    expect(chooser()).not.toBeInTheDocument()
    const [o] = live.state!.doc!.overlays
    expect(o.kind).toBe('text')
    expect(o.box.x).toBeCloseTo(0.25)
    expect(await screen.findByRole('textbox', { name: 'Your text' })).toHaveFocus()
  })

  it('a second tap on blank paper closes the chooser instead of moving it', async () => {
    await openFromStart()
    const page = await sheet()
    fireEvent.click(page, { clientX: 100, clientY: 100 })
    fireEvent.click(page, { clientX: 300, clientY: 300 })
    expect(chooser()).not.toBeInTheDocument()
  })

  it('Escape closes only the chooser, even with a panel open beside the paper', async () => {
    const user = await openFromStart()
    await pickFromMenu(user, 'Help')
    fireEvent.click(await sheet(), { clientX: 100, clientY: 100 })
    expect(chooser()).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(chooser()).not.toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Help' })).toBeInTheDocument()
  })

  it('with a mark selected, the first tap only lets go of it', async () => {
    await openFromStart()
    const page = await sheet()
    const pageId = live.state!.doc!.pages[0].id
    act(() => live.dispatch!({ type: 'addOverlay', overlay: { id: 'c1', pageId, kind: 'check', box: { x: 0.5, y: 0.5, w: 0.03, h: 0.02 } } }))
    fireEvent.click(page, { clientX: 100, clientY: 100 })
    await waitFor(() => expect(live.state!.selectedOverlayId).toBeNull())
    expect(chooser()).not.toBeInTheDocument()
    fireEvent.click(page, { clientX: 100, clientY: 100 })
    expect(chooser()).toBeInTheDocument()
  })
})
