import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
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

  it('closes Fill with AI and opens the Instructions and notes panel', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    await user.click(await screen.findByRole('button', { name: 'Add instructions' }))
    expect(screen.queryByRole('dialog', { name: 'Fill with AI' })).not.toBeInTheDocument()
    await waitFor(() => expect(seen.panel).toEqual({ id: 'notes' }))
  })
})
