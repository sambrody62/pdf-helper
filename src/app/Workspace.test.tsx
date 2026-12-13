import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))

import App from '../App'
import { change, fakeFormPdf, live, openFromStart, pdfFile, pickFromMenu, renderWorkspace } from './testHarness'

beforeEach(() => {
  localStorage.clear()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1)), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('the frame', () => {
  it('wears the kit theme at the root of the app', () => {
    const { container } = render(<App />)
    expect(container.firstElementChild).toHaveClass('ph-theme')
  })

  it('shows the Open screen inside the frame when no document is open', () => {
    renderWorkspace()
    expect(screen.getByRole('button', { name: 'Open a PDF' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Document actions' })).not.toBeInTheDocument()
  })

  it('shows the file name in the header and only Fill, Sign and Send in the dock', async () => {
    await openFromStart('Form W-9.pdf')
    expect(within(screen.getByRole('banner')).getByText('Form W-9.pdf')).toBeInTheDocument()
    const dock = screen.getByRole('group', { name: 'Document actions' })
    expect(within(dock).getAllByRole('button').map(b => b.textContent)).toEqual(['Fill', 'Sign', 'Send'])
  })

  it('scrolls the pages in the desk, which is the main area', async () => {
    await openFromStart()
    const desk = screen.getByRole('main')
    expect(desk).toHaveClass('ph-desk')
    expect(await within(desk).findByRole('group', { name: 'Page 1' })).toBeInTheDocument()
  })
})

describe('the ••• menu', () => {
  it('opens with focus on its first item; Escape closes it and focus goes back to More', async () => {
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(screen.getAllByRole('menuitem')[0]).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More' })).toHaveFocus()
  })

  it('Open from the menu opens a file picked after the menu has closed', async () => {
    const user = await openFromStart()
    await pickFromMenu(user, 'Open')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile('next.pdf'))
    expect(await within(screen.getByRole('banner')).findByText('next.pdf')).toBeInTheDocument()
  })

  it('Close with unsaved changes asks, and the question stays after the menu is gone', async () => {
    const user = await openFromStart()
    change()
    await pickFromMenu(user, 'Close PDF')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Close anyway' }))
    expect(await screen.findByRole('button', { name: 'Open a PDF' })).toBeInTheDocument()
  })
})

describe('files from outside the app', () => {
  it('opens a PDF dropped on the window', async () => {
    await openFromStart()
    fireEvent.drop(document.body, { dataTransfer: { types: ['Files'], files: [pdfFile('dropped.pdf')] } })
    expect(await within(screen.getByRole('banner')).findByText('dropped.pdf')).toBeInTheDocument()
  })

  it('guards closing the tab while there are unsaved changes', async () => {
    await openFromStart()
    change()
    const e = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(true)
  })
})

describe('the dock', () => {
  it('Send asks to save and the old Save window appears', async () => {
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('dialog', { name: 'Check before saving' })).toBeInTheDocument()
  })

  it('Sign opens the Sign window', async () => {
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'Sign' }))
    expect(await screen.findByRole('dialog', { name: 'Sign' })).toBeInTheDocument()
  })

  it('Escape with the AI window open closes only the window; the picked tool stays', async () => {
    const user = await openFromStart()
    await pickFromMenu(user, 'Add text')
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(live.state!.tool).toEqual({ kind: 'text' })
    expect(screen.getByRole('status', { name: 'What to do next' })).toHaveTextContent(/your words/)
    expect(screen.getByRole('button', { name: 'Fill' })).toHaveFocus()
  })
})
