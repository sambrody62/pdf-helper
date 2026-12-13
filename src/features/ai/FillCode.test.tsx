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

describe('Fill without an access code', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(service.fillForm).mockReset().mockRejectedValue(new AiServiceError('code'))
  })

  it('asks for one in the Fill panel, with the keyboard in the code box', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill' }))
    const panel = await screen.findByRole('complementary', { name: 'Fill' })
    expect(within(panel).getByRole('heading', { name: 'Access code' })).toBeInTheDocument()
    expect(within(panel).getByRole('textbox', { name: 'Access code' })).toHaveFocus()
    expect(within(panel).getByRole('button', { name: 'Save code' })).toBeDisabled()
  })
})
