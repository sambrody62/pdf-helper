import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
vi.mock('../shared/saveFile', async importOriginal => ({
  ...(await importOriginal<typeof import('../shared/saveFile')>()),
  saveFile: vi.fn(async (_name: string, make: () => Promise<Blob>) => { await make(); return true }),
}))

import { numberedPdf } from '../shared/buildPdf.testUtils'
import { saveFile } from '../shared/saveFile'
import { requestSave } from '../shared/saveRequest'
import { change, fakeFormPdf, live, openFromStart, pdfFile, pickFromMenu, renderWorkspace } from './testHarness'

beforeEach(() => {
  localStorage.clear()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1)), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const sendPanel = () => screen.getByRole('complementary', { name: 'Send' })
const workspace = () => document.querySelector('.ph-workspace')!

/** Open from the menu with unsaved changes, and pick next.pdf. */
async function openOverChanges() {
  const user = await openFromStart()
  change()
  await pickFromMenu(user, 'Open')
  await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile('next.pdf'))
  await screen.findByText('Open a new PDF?')
  return user
}

describe('Send in the dock', () => {
  it('opens the Send panel beside the paper, and Send again closes it', async () => {
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(within(sendPanel()).getByRole('button', { name: /Save PDF|Getting it ready/ })).toBeInTheDocument()
    expect(workspace()).toHaveAttribute('data-panel', 'send')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })

  it('requestSave() from anywhere opens Send', async () => {
    await openFromStart()
    act(() => requestSave())
    expect(sendPanel()).toBeInTheDocument()
  })

  it('a finished save says "PDF saved." above the dock', async () => {
    const user = userEvent.setup()
    renderWorkspace()
    const bytes = await numberedPdf(1)
    act(() => live.dispatch!({ type: 'open', name: 'two.pdf', bytes, pageCount: 1 }))
    await user.click(await screen.findByRole('button', { name: 'Send' }))
    await user.click(await within(sendPanel()).findByRole('button', { name: 'Save PDF' }, { timeout: 3000 }))
    const text = await screen.findByText('PDF saved.')
    expect(text.closest('.ph-message')).not.toBeNull()
    expect(text.closest('.ph-message')!.parentElement).toHaveAttribute('role', 'status')
  })

  it('More → Email PDF shows the email form in the same panel, and Back returns', async () => {
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await user.click(within(sendPanel()).getByRole('button', { name: 'More' }))
    await user.click(within(sendPanel()).getByRole('button', { name: 'Email PDF' }))
    expect(within(sendPanel()).getByRole('heading', { name: 'Email this PDF' })).toBeInTheDocument()
    expect(within(sendPanel()).getByRole('textbox', { name: 'To' })).toHaveFocus()
    await user.click(within(sendPanel()).getByRole('button', { name: 'Back' }))
    expect(within(sendPanel()).getByRole('button', { name: 'More' })).toBeInTheDocument()
  })

  it('the menu has no Email item any more', async () => {
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(screen.queryByRole('menuitem', { name: 'Email' })).not.toBeInTheDocument()
  })
})

/** A real one-page PDF with the Send panel open and Save PDF ready. */
async function openRealSend() {
  const user = userEvent.setup()
  renderWorkspace()
  const bytes = await numberedPdf(1)
  act(() => live.dispatch!({ type: 'open', name: 'two.pdf', bytes, pageCount: 1 }))
  change()
  await user.click(await screen.findByRole('button', { name: 'Send' }))
  return { user, save: await within(sendPanel()).findByRole('button', { name: 'Save PDF' }, { timeout: 3000 }) }
}

/** Save PDF fails, and the live message says so. */
async function failSave() {
  vi.mocked(saveFile).mockRejectedValueOnce(new Error('disk full'))
  const { user, save } = await openRealSend()
  await user.click(save)
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save the PDF.'))
  return user
}

describe('after a failed save', () => {
  it('Try again opens Send on Save PDF, and typing since the failure is still not saved', async () => {
    const user = await failSave()
    change('Jane Q')
    await user.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Try again' }))
    expect(live.state!.dirty).toBe(true)
    expect(vi.mocked(saveFile)).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(within(sendPanel()).getByRole('button', { name: 'Save PDF' })).toHaveFocus(), { timeout: 3000 })
  })

  it('the message goes when the PDF closes', async () => {
    await failSave()
    act(() => live.dispatch!({ type: 'close' }))
    expect(await screen.findByRole('button', { name: 'Open a PDF' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  })

  it('the message goes when another PDF opens', async () => {
    await failSave()
    const bytes = await numberedPdf(1)
    act(() => live.dispatch!({ type: 'open', name: 'next.pdf', bytes, pageCount: 1 }))
    expect(await within(screen.getByRole('banner')).findByText('next.pdf')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  })
})

describe('focus between Send steps', () => {
  const focusInPanel = () => expect(sendPanel().contains(document.activeElement)).toBe(true)

  it('"Save first" keeps focus inside the panel', async () => {
    const user = await openOverChanges()
    await user.click(screen.getByRole('button', { name: 'Save first' }))
    focusInPanel()
  })

  it('Back from the email form keeps focus inside the panel', async () => {
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await user.click(within(sendPanel()).getByRole('button', { name: 'More' }))
    await user.click(within(sendPanel()).getByRole('button', { name: 'Email PDF' }))
    await user.click(within(sendPanel()).getByRole('button', { name: 'Back' }))
    focusInPanel()
  })
})

describe('unsaved changes ask inside the Send panel', () => {
  it('Open from the menu asks in the panel, with focus on "Keep working"', async () => {
    await openOverChanges()
    expect(sendPanel()).toHaveTextContent('Your changes to w9.pdf will be lost unless you save first.')
    expect(within(sendPanel()).getByRole('button', { name: 'Keep working' })).toHaveFocus()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('"Save first" shows the Send choices and keeps her work', async () => {
    const user = await openOverChanges()
    await user.click(screen.getByRole('button', { name: 'Save first' }))
    expect(within(sendPanel()).getByRole('button', { name: /Save PDF|Getting it ready/ })).toBeInTheDocument()
    expect(within(screen.getByRole('banner')).getByText('w9.pdf')).toBeInTheDocument()
  })

  it('"Open anyway" opens the file she picked and closes the panel', async () => {
    const user = await openOverChanges()
    await user.click(screen.getByRole('button', { name: 'Open anyway' }))
    expect(await within(screen.getByRole('banner')).findByText('next.pdf')).toBeInTheDocument()
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })

  it('"Keep working" closes the panel, keeps her work and puts focus on a dock button', async () => {
    const user = await openOverChanges()
    await user.click(screen.getByRole('button', { name: 'Keep working' }))
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(within(screen.getByRole('banner')).getByText('w9.pdf')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fill' })).toHaveFocus()
  })

  it('Escape means "Keep working"', async () => {
    const user = await openOverChanges()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(within(screen.getByRole('banner')).getByText('w9.pdf')).toBeInTheDocument()
  })

  it('Close PDF asks "Close this PDF?", and "Close anyway" goes back to the start', async () => {
    const user = await openFromStart()
    change()
    await pickFromMenu(user, 'Close PDF')
    expect(within(sendPanel()).getByText('Close this PDF?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close anyway' }))
    expect(await screen.findByRole('button', { name: 'Open a PDF' })).toHaveFocus()
  })

  it('a picked tool stays when Escape closes the question', async () => {
    const user = await openFromStart()
    act(() => live.dispatch!({ type: 'setTool', tool: { kind: 'signature', dataUrl: 'data:,', aspect: 3 } }))
    change()
    await pickFromMenu(user, 'Close PDF')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument())
    expect(live.state!.tool.kind).toBe('signature')
  })
})
