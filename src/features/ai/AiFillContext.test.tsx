import { describe, it, expect, beforeEach, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as service from '../../shared/aiService'
import * as facts from '../../shared/factStore'
import * as instructions from '../../shared/formNotes'
import * as pages from '../../shared/paperPages'
import * as search from '../../shared/paperSearch'
import * as describe_ from './describeFields'
import { fields, reply, setup } from './aiFill.testUtils'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 2 }), destroy: () => {} }),
}))
vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn() }))
vi.mock('../../shared/factStore', async orig => ({ ...(await orig()), listFacts: vi.fn(), addFacts: vi.fn() }))
vi.mock('../../shared/formNotes', () => ({ instructionsFor: vi.fn() }))
vi.mock('../../shared/paperPages', () => ({ loadPaperPages: vi.fn() }))
vi.mock('../../shared/paperSearch', () => ({ selectExcerpts: vi.fn() }))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))

const order = { title: 'Court order 123-45-6789', page: 3, text: 'Case No. 22-FA-1. Father SSN 987-65-4321.' }
const county = { id: 'q1', text: 'What county do you live in?', fields: ['county'], help: '', researchable: false }

const open = async () => {
  const user = userEvent.setup()
  setup()
  await user.click(await screen.findByRole('button', { name: 'Fill' }))
  return user
}

describe('Fill: the form\'s instructions and her papers', () => {
  beforeEach(() => {
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ firstName: 'Jane', ssn: '123-45-6789' }))
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(facts.listFacts).mockResolvedValue([])
    vi.mocked(instructions.instructionsFor).mockResolvedValue([{ title: 'Instructions', text: 'Use SSN 123-45-6789 in box 4.', page: 2 }])
    vi.mocked(pages.loadPaperPages).mockResolvedValue([order])
    vi.mocked(search.selectExcerpts).mockImplementation((_needs, list, hide) =>
      list.map((p, i) => ({ id: `x${i + 1}`, text: hide(p.text), source: p.title, page: p.page })))
    vi.mocked(service.fillForm).mockReset()
      .mockResolvedValueOnce(reply({ values: { name: 'Jane', county: 'Mercer' }, sources: { name: 'instructions', county: 'x1' }, questions: [county] }))
      .mockResolvedValueOnce(reply({}))
  })

  it('sends the instructions for this form and passages from her papers, with private numbers hidden', async () => {
    await open()
    await vi.waitFor(() => expect(service.fillForm).toHaveBeenCalled())
    expect(instructions.instructionsFor).toHaveBeenCalledWith(new Uint8Array([1]))
    const sent = vi.mocked(service.fillForm).mock.calls[0][0]
    expect(sent.instructions).toEqual([{ title: 'Instructions', text: 'Use SSN [SSN] in box 4.', page: 2 }])
    expect(sent.excerpts).toEqual([{ id: 'x1', text: 'Case No. 22-FA-1. Father SSN [SSN on file].', source: 'Court order [SSN]', page: 3 }])
    expect(JSON.stringify(sent)).not.toMatch(/6789|4321/)
  })

  it('searches her papers for the boxes\' words, then for the AI\'s questions too', async () => {
    const user = await open()
    await screen.findByRole('region', { name: 'County' })
    expect(vi.mocked(search.selectExcerpts).mock.calls[0][0]).toEqual(['Full name', 'I agree', 'State', 'Social Security number', 'County'])
    await user.click(screen.getByRole('button', { name: "I don't know" }))
    await user.click(within(await screen.findByRole('region', { name: county.text })).getByRole('button', { name: "I don't know" }))
    await vi.waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(vi.mocked(search.selectExcerpts).mock.calls[1][0]).toContain(county.text)
  })

  it('says an answer came from the form\'s instructions, or from a paper and its page', async () => {
    localStorage.removeItem('pdf-helper.my-details')
    const user = await open()
    expect(await screen.findByText('From the form’s instructions')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Use this: Full name' }))
    expect(await screen.findByText('From Court order 123-45-6789, page 3')).toBeInTheDocument()
  })

  it('still fills when the instructions or papers cannot be opened', async () => {
    vi.mocked(instructions.instructionsFor).mockRejectedValue(new Error('blocked'))
    vi.mocked(pages.loadPaperPages).mockRejectedValue(new Error('blocked'))
    await open()
    await vi.waitFor(() => expect(service.fillForm).toHaveBeenCalled())
    const sent = vi.mocked(service.fillForm).mock.calls[0][0]
    expect(sent.instructions).toBeUndefined()
  })
})
