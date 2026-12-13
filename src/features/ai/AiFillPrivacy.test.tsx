import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as service from '../../shared/aiService'
import * as facts from '../../shared/factStore'
import * as describe_ from './describeFields'
import * as papers from '../../shared/paperPages'
import * as notes from '../../shared/formNotes'
import { fields, reply, setup } from './aiFill.testUtils'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 2 }), destroy: () => {} }),
}))
vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn(), research: vi.fn() }))
vi.mock('../../shared/factStore', async orig => ({ ...(await orig()), listFacts: vi.fn(), addFacts: vi.fn() }))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))
vi.mock('../../shared/paperPages', () => ({ loadPaperPages: vi.fn(async () => []) }))
vi.mock('../../shared/formNotes', async orig => ({ ...(await orig()), instructionsFor: vi.fn(async () => []) }))

const ME = { firstName: 'Jane', ssn: '123-45-6789', ein: '98-7654321', licenseNumber: 'D1234567' }
const REAL = ['6789', '7654321', '1234567']

describe('what Fill sends: her private numbers never leave the device', () => {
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
    await user.click(await screen.findByRole('button', { name: 'Fill' }))
    await vi.waitFor(() => expect(service.fillForm).toHaveBeenCalled())
    const body = vi.mocked(service.fillForm).mock.calls[0][0]
    const sent = JSON.stringify(body)
    for (const n of REAL) expect(sent).not.toContain(n)
    expect(body.details).toMatchObject({ ssn: '[SSN]', ein: '[EIN]', "driver's license": "[Driver's license]" })
    const tin = body.fields.find(f => f.name === 'tin')
    expect(tin?.label).toBe('Your EIN on file: [EIN]')
    expect(body.fields.find(f => f.name === 'pick')?.options?.[0]).toEqual({ value: 'a', label: 'SSN ending [SSN]' })
  })
})

describe('what goes over the wire: the request body itself', () => {
  const county = { id: 'q1', text: 'What county do you live in?', fields: ['county'], help: '', researchable: false }
  const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })

  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('pdf-helper.my-details', JSON.stringify(ME))
    localStorage.setItem(service.ACCESS_CODE_KEY, 'code')
    vi.stubEnv('VITE_AI_SERVICE_URL', 'https://ai.invalid')
    vi.mocked(service.fillForm).mockReset().mockImplementation(async (...args) => (await vi.importActual<typeof service>('../../shared/aiService')).fillForm(...args))
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(facts.listFacts).mockResolvedValue([])
    vi.mocked(facts.addFacts).mockImplementation(async list => list.map((f, i) => ({ ...f, id: `new${i}` })))
    vi.mocked(papers.loadPaperPages).mockResolvedValue([{ title: 'Tax letter 123-45-6789', page: 1, text: 'County: Mercer. SSN 123-45-6789, EIN 98-7654321, license D1234567.' }])
    vi.mocked(notes.instructionsFor).mockResolvedValue([{ title: 'Line 2', text: 'Use SSN 123456789 here.' }])
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

  it('papers, instructions and her round-2 answers reach the service only as placeholders', async () => {
    const wire = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(ok(reply({ questions: [county] })))
      .mockResolvedValueOnce(ok(reply()))
    vi.stubGlobal('fetch', wire)
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill' }))
    await user.type(await screen.findByRole('textbox', { name: `Answer: ${county.text}` }), 'Mercer, my SSN is 123-45-6789')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await vi.waitFor(() => expect(wire).toHaveBeenCalledTimes(2))
    const bodies = wire.mock.calls.map(([, init]) => String(init?.body))
    for (const body of bodies) for (const n of REAL) expect(body).not.toContain(n)
    expect(JSON.parse(bodies[0]).excerpts[0].text).toContain('SSN [SSN]')
    expect(bodies[0]).toMatch(/Use SSN \[SSN\] here/)
    expect(JSON.parse(bodies[1]).answers).toEqual([{ question: county.text, answer: 'Mercer, my SSN is [SSN]' }])
  })
})
