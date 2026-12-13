import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, screen, waitFor } from '@testing-library/react'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
vi.mock('../shared/useFormFields', () => ({
  useFormFields: () => [{ name: 'county', label: 'County', type: 'text', source: 0, box: { x: 0.1, y: 0.2, w: 0.4, h: 0.05 } }],
  useFormValues: () => ({}),
}))

import { change, fakeFormPdf, live, openFromStart, pickFromMenu } from './testHarness'

beforeEach(() => {
  localStorage.clear()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1)), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('focus after a menu item that does not open a window', () => {
  it.each(['Add text', 'Add a checkmark', "Add today's date"])(
    '%s puts focus on Cancel; Escape cancels and focus goes to More', async item => {
      const user = await openFromStart()
      await pickFromMenu(user, item)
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

describe('Email from the menu with a box still empty', () => {
  it('tapping the box closes the window and puts the cursor in that box', async () => {
    const user = await openFromStart()
    const box = await screen.findByRole('textbox', { name: 'County' })
    act(() => live.dispatch!({ type: 'markAsked', boxes: [{ name: 'county', label: 'County' }] }))
    await pickFromMenu(user, 'Email')
    await screen.findByRole('dialog', { name: '1 box is still empty' })
    await user.click(screen.getByRole('button', { name: 'County' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(box).toHaveFocus())
  })
})
