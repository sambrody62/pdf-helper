import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
vi.mock('../shared/factDb', () => import('../shared/factDb.memory.testutil'))

import { fakeFormPdf, pdfFile, renderWorkspace } from './testHarness'

beforeEach(() => {
  localStorage.clear()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1)), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

async function openFirstTime() {
  const user = userEvent.setup()
  renderWorkspace({ welcomed: false })
  await user.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
  await screen.findByRole('group', { name: 'Document actions' })
  return user
}

const WORDS = 'Add a paper that shows your name and address, like a bill. Then they fill in by themselves.'

describe('Welcome', () => {
  it('shows on the first visit only, with the approved words and no license button', async () => {
    const user = await openFirstTime()
    const panel = await screen.findByRole('complementary', { name: 'Welcome' })
    expect(panel).toHaveTextContent(WORDS)
    expect(panel).not.toHaveTextContent(/license/i)
    await user.click(within(panel).getByRole('button', { name: 'Skip' }))
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    cleanup()
    await openFirstTime()
    expect(screen.queryByRole('complementary', { name: 'Welcome' })).not.toBeInTheDocument()
  })

  it('does not show for someone who already saved her details', async () => {
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ firstName: 'Jane' }))
    await openFirstTime()
    expect(screen.queryByRole('complementary', { name: 'Welcome' })).not.toBeInTheDocument()
  })

  it('still shows when storage throws, and Skip closes it', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    const user = await openFirstTime()
    const panel = await screen.findByRole('complementary', { name: 'Welcome' })
    await user.click(within(panel).getByRole('button', { name: 'Skip' }))
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })

  it('Add a paper opens You at the add-paper step', async () => {
    const user = await openFirstTime()
    const panel = await screen.findByRole('complementary', { name: 'Welcome' })
    await user.click(within(panel).getByRole('button', { name: 'Add a paper' }))
    const you = screen.getByRole('complementary', { name: 'You' })
    expect(within(you).getByLabelText('Add a PDF or photo')).toHaveFocus()
  })
})
