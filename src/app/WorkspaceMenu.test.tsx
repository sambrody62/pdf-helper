import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
vi.mock('../shared/factDb', () => import('../shared/factDb.memory.testutil'))

import { resetFactDb } from '../shared/factDb.memory.testutil'
import { fakeFormPdf, live, openFromStart, pickFromMenu } from './testHarness'

beforeEach(() => {
  localStorage.clear()
  resetFactDb()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1)), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers() })

const menuNames = () => within(screen.getByRole('menu')).getAllByRole('menuitem').map(i => i.textContent)

describe('the ••• menu', () => {
  it('lists Open, Close, Pages, Add instructions, You, Help, then the temporary items; My details and My documents are gone', async () => {
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(menuNames()).toEqual([
      'Open', 'Close PDF', 'Pages', 'Add instructions', 'You · details & papers', 'Help',
      'Fill my details', 'Add text', 'Add a checkmark', "Add today's date",
    ])
  })

  it('"Add instructions" opens the Instructions and notes panel, and says "Instructions and notes" once a note exists', async () => {
    const user = await openFromStart()
    await pickFromMenu(user, 'Add instructions')
    const panel = screen.getByRole('complementary', { name: 'Instructions and notes' })
    await user.type(within(panel).getByRole('textbox', { name: 'Type a note' }), 'Use my maiden name')
    await user.click(within(panel).getByRole('button', { name: 'Add note' }))
    expect(await screen.findByText('Your note is added.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'More' }))
    await waitFor(() => expect(menuNames()).toContain('Instructions and notes'))
    expect(menuNames()).not.toContain('Add instructions')
  })

  it('"You · details & papers" opens the You panel; Escape closes it and focus goes back to More', async () => {
    const user = await openFromStart()
    await pickFromMenu(user, 'You · details & papers')
    const panel = screen.getByRole('complementary', { name: 'You' })
    expect(within(panel).getByRole('heading', { name: 'Your details' })).toBeInTheDocument()
    expect(within(panel).getByRole('heading', { name: 'Private numbers' })).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Add your details' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More' })).toHaveFocus()
  })
})

describe('temporary menu items', () => {
  it('Fill my details opens its window, which stays after the menu closes; closing it puts focus on More', async () => {
    const user = await openFromStart()
    await pickFromMenu(user, 'Fill my details')
    await act(async () => { await new Promise(r => setTimeout(r, 20)) })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(await screen.findByRole('dialog', { name: 'Fill my details' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Fill my details' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More' })).toHaveFocus()
  })

  it.each([
    ['Add text', 'text', /your words/],
    ['Add a checkmark', 'check', /checkmark goes/],
    ["Add today's date", 'date', /date goes/],
  ] as const)('%s picks the tool and says to tap the page', async (item, kind, words) => {
    const user = await openFromStart()
    await pickFromMenu(user, item)
    expect(live.state!.tool).toEqual({ kind })
    expect(screen.getByRole('status', { name: 'What to do next' })).toHaveTextContent(words)
  })
})
