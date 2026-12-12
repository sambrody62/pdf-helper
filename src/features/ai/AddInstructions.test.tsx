import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as service from '../../shared/aiService'
import { resetFactDb } from '../../shared/factDb.memory.testutil'
import * as describe_ from './describeFields'
import { fields, reply, setup } from './aiFill.testUtils'

vi.mock('../../shared/factDb', () => import('../../shared/factDb.memory.testutil'))
vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 2 }), destroy: () => {} }),
}))
vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn() }))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))

const open = async () => {
  const user = userEvent.setup()
  setup()
  await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
  return user
}

describe('Fill with AI: Add instructions', () => {
  beforeEach(() => {
    resetFactDb()
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply({ values: { name: 'Jane' }, sources: { name: 'details' } }))
  })

  it('stays closed until she asks for it', async () => {
    await open()
    expect(await screen.findByRole('button', { name: 'Add instructions' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Instructions for this form' })).not.toBeInTheDocument()
  })

  it('moves the keyboard into the box when it opens, and back to its button when it closes', async () => {
    const user = await open()
    await user.click(await screen.findByRole('button', { name: 'Add instructions' }))
    expect(screen.getByLabelText('Add a PDF or photo')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Close instructions' }))
    expect(screen.getByRole('button', { name: 'Add instructions' })).toHaveFocus()
  })

  it('keeps a typed note for this form and fills again with it', async () => {
    const user = await open()
    await user.click(await screen.findByRole('button', { name: 'Add instructions' }))
    const box = screen.getByRole('region', { name: 'Instructions for this form' })
    await user.click(within(box).getByRole('button', { name: 'Write a note' }))
    await user.type(within(box).getByLabelText('Your note'), 'Use my maiden name')
    await user.click(within(box).getByRole('button', { name: 'Save note' }))
    expect(await within(box).findByText('Use my maiden name')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Fill again with these' }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(vi.mocked(service.fillForm).mock.calls[1][0].instructions).toEqual([{ title: 'Your note', text: 'Use my maiden name', kind: 'note' }])
    expect(screen.queryByRole('region', { name: 'Instructions for this form' })).not.toBeInTheDocument()
  })
})
