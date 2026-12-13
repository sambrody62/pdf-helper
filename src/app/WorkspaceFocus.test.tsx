import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
vi.mock('../shared/useFormFields', () => ({
  useFormFields: () => [{ name: 'county', label: 'County', type: 'text', source: 0, box: { x: 0.1, y: 0.2, w: 0.4, h: 0.05 } }],
  useFormValues: () => ({}),
  useSignLines: () => [],
}))

import { change, fakeFormPdf, live, openFromStart, pickFromMenu } from './testHarness'

beforeEach(() => {
  localStorage.clear()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1)), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('focus when a tool is picked or a window closes', () => {
  it('a picked signature puts focus on Cancel; Escape cancels and focus goes to More', async () => {
    const user = await openFromStart()
    await screen.findByRole('img', { name: 'Picture of page 1' })
    ;(document.activeElement as HTMLElement | null)?.blur()
    act(() => live.dispatch!({ type: 'setTool', tool: { kind: 'signature', dataUrl: 'data:,', aspect: 3 } }))
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(live.state!.tool).toEqual({ kind: 'select' })
    expect(screen.getByRole('button', { name: 'More' })).toHaveFocus()
  })

  it('Close PDF puts focus on Open a PDF', async () => {
    const user = await openFromStart()
    await pickFromMenu(user, 'Close PDF')
    expect(await screen.findByRole('button', { name: 'Open a PDF' })).toHaveFocus()
  })

  it('Close anyway after the question puts focus on Open a PDF', async () => {
    const user = await openFromStart()
    change()
    await pickFromMenu(user, 'Close PDF')
    await user.click(await screen.findByRole('button', { name: 'Close anyway' }))
    expect(await screen.findByRole('button', { name: 'Open a PDF' })).toHaveFocus()
  })
})

describe('Send → More → Email PDF with a box still empty', () => {
  it('tapping the box closes the panel and puts the cursor in that box', async () => {
    const user = await openFromStart()
    const box = await screen.findByRole('textbox', { name: 'County' })
    act(() => live.dispatch!({ type: 'markAsked', boxes: [{ name: 'county', label: 'County' }] }))
    await user.click(screen.getByRole('button', { name: 'Send' }))
    const panel = screen.getByRole('complementary', { name: 'Send' })
    await user.click(within(panel).getByRole('button', { name: 'More' }))
    await user.click(within(panel).getByRole('button', { name: 'Email PDF' }))
    expect(screen.getByRole('button', { name: 'Send anyway' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'County' }))
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    await waitFor(() => expect(box).toHaveFocus())
  })
})
