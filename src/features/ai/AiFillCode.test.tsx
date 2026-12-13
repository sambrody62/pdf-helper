import { describe, it, expect, beforeEach, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as service from '../../shared/aiService'
import { AiServiceError } from '../../shared/aiService'
import * as describe_ from './describeFields'
import { fields, setup } from './aiFill.testUtils'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 2 }), destroy: () => {} }),
}))
vi.mock('../../shared/factDb', () => import('../../shared/factDb.memory.testutil'))
vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn() }))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))

describe('Fill with AI without an access code', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(service.fillForm).mockReset().mockRejectedValue(new AiServiceError('code'))
  })

  it('still asks for one: the old window shows the access code step', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    const dialog = await screen.findByRole('dialog', { name: 'Access code' })
    expect(within(dialog).getByRole('textbox', { name: 'Access code' })).toHaveFocus()
    expect(within(dialog).getByRole('button', { name: 'Save code' })).toBeDisabled()
  })
})
