import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
vi.mock('../shared/factDb', () => import('../shared/factDb.memory.testutil'))

import { resetFactDb } from '../shared/factDb.memory.testutil'
import { fakeFormPdf, live, openFromStart, pickFromMenu, renderWorkspace } from './testHarness'

beforeEach(() => {
  localStorage.clear()
  resetFactDb()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1)), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers() })

const menuNames = () => within(screen.getByRole('menu')).getAllByRole('menuitem').map(i => i.textContent)

describe('the ••• menu', () => {
  it('lists Open, Take a picture, Close, Pages, Add instructions, You and Help; Fill my details moved into Fill, and adding text, a checkmark or a date moved to the paper', async () => {
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(menuNames()).toEqual([
      'Open', 'Take a picture of a paper form', 'Close PDF', 'Pages', 'Add instructions', 'You · details & papers', 'Help',
    ])
  })

  it('"Take a picture of a paper form" opens the picture steps in a panel', async () => {
    const user = await openFromStart()
    await pickFromMenu(user, 'Take a picture of a paper form')
    const panel = screen.getByRole('complementary', { name: 'Picture of a paper' })
    expect(within(panel).getByText(/lay the paper flat/i)).toBeInTheDocument()
  })

  it('the Open screen\'s "Take a picture of a paper form" opens the same panel before any PDF is open', async () => {
    const user = userEvent.setup()
    renderWorkspace()
    await user.click(screen.getByRole('button', { name: 'Take a picture of a paper form' }))
    expect(screen.getByRole('complementary', { name: 'Picture of a paper' })).toBeInTheDocument()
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

  it('"Undo last Fill" shows only while the last Fill can be undone, and takes it back from the keyboard', async () => {
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(menuNames()).not.toContain('Undo last Fill')
    await user.keyboard('{Escape}')
    act(() => {
      live.dispatch!({ type: 'setField', name: 'City', value: 'Austin' })
      live.dispatch!({ type: 'fillBegin', id: 'f1' })
      live.dispatch!({ type: 'fillSure', byFill: true, rows: [{ name: 'Name', value: 'Jane', source: { kind: 'details' } }] })
    })
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(menuNames()).toContain('Undo last Fill')
    screen.getByRole('menuitem', { name: 'Undo last Fill' }).focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Fill undone.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More' })).toHaveFocus()
    expect(live.state!.doc!.fields).toEqual({ City: 'Austin' })
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(menuNames()).not.toContain('Undo last Fill')
  })
})
