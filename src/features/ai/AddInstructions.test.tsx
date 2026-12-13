import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as service from '../../shared/aiService'
import { resetFactDb } from '../../shared/factDb.memory.testutil'
import * as describe_ from './describeFields'
import { fields, reply, seen, setup } from './aiFill.testUtils'

vi.mock('../../shared/factDb', () => import('../../shared/factDb.memory.testutil'))
vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 2 }), destroy: () => {} }),
}))
vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn() }))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))

describe('Fill with AI: Add instructions', () => {
  beforeEach(() => {
    resetFactDb()
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply({ values: { name: 'Jane' }, sources: { name: 'details' } }))
  })

  it('with nothing on screen yet, closes Fill with AI and opens the Instructions and notes panel', async () => {
    vi.mocked(service.fillForm).mockResolvedValue(reply())
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    await user.click(await screen.findByRole('button', { name: 'Add instructions' }))
    expect(screen.queryByRole('dialog', { name: 'Fill with AI' })).not.toBeInTheDocument()
    await waitFor(() => expect(seen.panel).toEqual({ id: 'notes' }))
  })

  it('warns first when answers are on screen: Stay keeps them, Continue clears them and opens the panel', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    await user.click(await screen.findByRole('button', { name: 'Add instructions' }))
    const dialog = screen.getByRole('dialog', { name: 'Fill with AI' })
    const warn = within(dialog).getByRole('group', { name: 'Add instructions?' })
    expect(warn).toHaveTextContent('Your answers so far will be cleared. Press Fill again after adding instructions.')
    expect(within(warn).getByRole('button', { name: 'Stay' })).toHaveFocus()
    await user.click(within(warn).getByRole('button', { name: 'Stay' }))
    expect(screen.queryByRole('group', { name: 'Add instructions?' })).not.toBeInTheDocument()
    expect(within(dialog).getByDisplayValue('Jane')).toBeInTheDocument()
    expect(seen.panel).toBeNull()

    await user.click(within(dialog).getByRole('button', { name: 'Add instructions' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.queryByRole('dialog', { name: 'Fill with AI' })).not.toBeInTheDocument()
    await waitFor(() => expect(seen.panel).toEqual({ id: 'notes' }))
  })
})
