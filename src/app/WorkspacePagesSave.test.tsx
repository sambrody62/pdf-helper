import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PDFDocument } from 'pdf-lib'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 200, height: 400 })),
  pageAspect: vi.fn(async () => 0.5),
}))

import { buildPdf } from '../shared/buildPdf'
import { allStreams, hex, overlay, pageContent } from '../shared/buildPdf.testUtils'
import { fakeFormPdf, live, pickFromMenu, renderWorkspace } from './testHarness'

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(2)), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

/** Two pages, 101 and 202 wide so each can be told apart, with a real text box on page 2. */
async function twoPagePdf() {
  const doc = await PDFDocument.create()
  doc.addPage([101, 400])
  const second = doc.addPage([202, 400])
  doc.getForm().createTextField('county').addToPage(second, { x: 10, y: 300, width: 150, height: 20 })
  return doc.save()
}

describe('turning and moving pages from the Pages panel', () => {
  it('keeps the marks, the box values and the page order in step in the saved PDF', async () => {
    const user = userEvent.setup()
    renderWorkspace()
    const bytes = await twoPagePdf()
    act(() => live.dispatch!({ type: 'open', name: 'two.pdf', bytes, pageCount: 2 }))
    await screen.findByRole('group', { name: 'Document actions' })
    const [, second] = live.state!.doc!.pages
    act(() => {
      live.dispatch!({ type: 'addOverlay', overlay: overlay({ id: 'm1', kind: 'text', pageId: second.id, text: 'Hello', fontSize: 0.05, box: { x: 0.1, y: 0.5, w: 0.5, h: 0.07 } }) })
      live.dispatch!({ type: 'setField', name: 'county', value: 'Mercer' })
    })

    await pickFromMenu(user, 'Pages')
    const panel = screen.getByRole('complementary', { name: 'Pages' })
    await user.click(within(panel).getByRole('button', { name: 'Page 2' }))
    await user.click(within(panel).getByRole('button', { name: 'Turn page 2' }))
    await user.click(within(panel).getByRole('button', { name: 'Move page 2 up' }))

    const saved = await PDFDocument.load(await buildPdf(live.state!.doc!))
    const [first, last] = saved.getPages()
    expect(saved.getPageCount()).toBe(2)
    expect(first.getWidth()).toBe(202)
    expect(last.getWidth()).toBe(101)
    expect(first.getRotation().angle).toBe(90)
    expect(last.getRotation().angle).toBe(0)
    // Marks sit in the page's own frame, so the turn does not move them: 0.05 * 400 = 20 pt text at x 20.2, y 181.
    expect(pageContent(first)).toContain(`<${hex('Hello')}> Tj`)
    expect(pageContent(first)).toMatch(/1 0 0 1 20\.2\d* 181 Tm/)
    expect(pageContent(last)).not.toContain(hex('Hello'))
    expect(allStreams(saved)).toMatch(/Mercer|4D6572636572/)
  })
})
