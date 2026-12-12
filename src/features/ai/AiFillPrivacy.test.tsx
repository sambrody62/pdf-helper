import { describe, it, expect, beforeEach, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as service from '../../shared/aiService'
import * as facts from '../../shared/factStore'
import * as describe_ from './describeFields'
import { fields, reply, setup } from './aiFill.testUtils'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 2 }), destroy: () => {} }),
}))
vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn(), research: vi.fn() }))
vi.mock('../../shared/factStore', async orig => ({ ...(await orig()), listFacts: vi.fn(), addFacts: vi.fn() }))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))

const ME = { firstName: 'Jane', ssn: '123-45-6789', ein: '98-7654321', licenseNumber: 'D1234567' }
const REAL = ['6789', '7654321', '1234567']

describe('what Fill with AI sends: her private numbers never leave the device', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('pdf-helper.my-details', JSON.stringify(ME))
    vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply({ values: { name: 'Jane' } }))
    vi.mocked(facts.listFacts).mockResolvedValue([
      { id: 'k1', docId: 'd1', page: 1, edited: false, text: 'EIN 987654321, license D-1234567', source: 'IRS letter 98 7654321' },
    ])
  })

  it('hides her SSN, EIN and license even when the form itself prints them next to a box', async () => {
    vi.mocked(describe_.readAiFields).mockResolvedValue([
      ...fields,
      { name: 'tin', type: 'text', page: 1, label: 'Your EIN on file: 98-7654321', section: 'For SSN 123-45-6789', row: 'License D1234567' },
      { name: 'pick', type: 'radio', page: 1, label: 'Which number', options: [{ value: 'a', label: 'SSN ending 123456789' }, { value: 'b', label: 'Other' }] },
    ])
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    await screen.findByRole('textbox', { name: 'Answer for Full name' })
    const body = vi.mocked(service.fillForm).mock.calls[0][0]
    const sent = JSON.stringify(body)
    for (const n of REAL) expect(sent).not.toContain(n)
    expect(body.details).toMatchObject({ ssn: '[SSN]', ein: '[EIN]', "driver's license": "[Driver's license]" })
    const tin = body.fields.find(f => f.name === 'tin')
    expect(tin?.label).toBe('Your EIN on file: [EIN]')
    expect(body.fields.find(f => f.name === 'pick')?.options?.[0]).toEqual({ value: 'a', label: 'SSN ending [SSN]' })
  })
})
