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

describe('Fill: Add instructions', () => {
  beforeEach(() => {
    resetFactDb()
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply({ values: { name: 'Jane' }, unsure: ['name'] }))
  })

  it('opens the Instructions and notes panel in place of Fill, keeping her answers to check', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill' }))
    const panel = await screen.findByRole('complementary', { name: 'Fill' })
    const add = await within(panel).findByRole('button', { name: 'Add instructions' })
    expect(add).toHaveClass('ph-button', 'ph-button--quiet')
    await user.click(add)
    expect(screen.queryByRole('complementary', { name: 'Fill' })).not.toBeInTheDocument()
    await waitFor(() => expect(seen.panel).toEqual({ id: 'notes' }))
    expect(seen.doc?.status.name).toMatchObject({ kind: 'review', value: 'Jane' })
  })
})
