import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as service from '../../shared/aiService'
import * as facts from '../../shared/factStore'
import * as describe_ from './describeFields'
import { fields, reply, seen, setup } from './aiFill.testUtils'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 2 }), destroy: () => {} }),
}))
vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn(), research: vi.fn() }))
vi.mock('../../shared/factStore', async orig => ({ ...(await orig()), listFacts: vi.fn(), addFacts: vi.fn() }))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))

const county = { id: 'q1', text: 'What county do you live in?', fields: ['county'], help: 'The county where your home is.', researchable: false }
const court = { id: 'q2', text: "What is the court's address?", fields: [], help: '', researchable: true, search: 'Address of the Dane County Courthouse, Madison, Wisconsin' }
const side = { id: 'q3', text: 'Which side are you on?', fields: ['state'], help: '', researchable: false, choices: ['Petitioner', 'Respondent'] }

const card = (name: string) => screen.findByRole('region', { name })
const answerBox = (q: { text: string }) => screen.getByRole('textbox', { name: `Answer: ${q.text}` })

async function fill(questions: object[] = [county, court]) {
  vi.mocked(service.fillForm).mockReset()
    .mockResolvedValueOnce(reply({ questions: questions as service.ServiceQuestion[] }))
    .mockResolvedValueOnce(reply({ values: { county: 'Mercer' }, sources: { county: 'answer' } }))
  const user = userEvent.setup()
  setup()
  await user.click(await screen.findByRole('button', { name: 'Fill' }))
  return user
}

describe('answering a question', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(facts.listFacts).mockResolvedValue([])
    vi.mocked(facts.addFacts).mockImplementation(async list => list.map((f, i) => ({ ...f, id: `new${i}` })))
    vi.mocked(service.research).mockReset()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('sends her answers back, saves what she typed for next time, and fills more', async () => {
    const user = await fill()
    await card(county.text)
    await user.type(answerBox(county), 'Mercer{Enter}')
    await user.click(within(await card(court.text)).getByRole('button', { name: 'Not for me' }))
    await waitFor(() => expect(seen.fields.county).toBe('Mercer'))
    expect(seen.doc?.status.county).toEqual({ kind: 'filled', source: { kind: 'answer' } })
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers).toEqual([
      { question: county.text, answer: 'Mercer' },
      { question: court.text, answer: 'Not for me' },
    ])
    expect(facts.addFacts).toHaveBeenCalledWith([{ docId: null, text: `${county.text} Mercer`, source: 'You told us', edited: false }])
  })

  it('never sends a private number she types as an answer', async () => {
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ firstName: 'Jane', ssn: '123-45-6789' }))
    const user = await fill([county])
    await card(county.text)
    await user.type(answerBox(county), 'Mercer, my SSN is 123456789{Enter}')
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    const sent = vi.mocked(service.fillForm).mock.calls[1][0]
    expect(JSON.stringify(sent)).not.toContain('123456789')
    expect(sent.answers[0]).toEqual({ question: county.text, answer: 'Mercer, my SSN is [SSN]' })
  })

  it('a choice is answered with one tap, and Not for me is not offered for it', async () => {
    const user = await fill([side])
    const c = await card(side.text)
    expect(within(c).queryByRole('textbox')).not.toBeInTheDocument()
    expect(within(c).queryByRole('button', { name: 'Not for me' })).not.toBeInTheDocument()
    await user.click(within(c).getByRole('button', { name: 'Respondent' }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers).toEqual([{ question: side.text, answer: 'Respondent' }])
  })

  it('offers Look it up only for public facts, shows the answer with its sources, and Use this sends it', async () => {
    vi.mocked(service.research).mockResolvedValue({ answer: '175 S Broad St, Trenton', sources: [{ title: 'NJ Courts', url: 'https://njcourts.gov/x' }] })
    const user = await fill()
    expect(within(await card(county.text)).queryByRole('button', { name: 'Look it up' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: "I don't know" }))
    const c = await card(court.text)
    await user.click(within(c).getByRole('button', { name: 'Look it up' }))
    expect(await within(c).findByText('175 S Broad St, Trenton')).toBeInTheDocument()
    expect(within(c).getByText('Looked up online. It can be wrong — check it.')).toBeInTheDocument()
    expect(within(c).getByRole('link', { name: 'NJ Courts' })).toHaveAttribute('href', 'https://njcourts.gov/x')
    expect(vi.mocked(service.research).mock.calls[0][0]).toMatchObject({ question: court.search })
    await user.click(within(c).getByRole('button', { name: 'Use this' }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers[1]).toEqual({ question: court.text, answer: '175 S Broad St, Trenton' })
  })

  it('Type it, or Change it after a look-up, gives her an answer box', async () => {
    vi.mocked(service.research).mockResolvedValue({ answer: '175 S Broad St', sources: [] })
    const user = await fill([court])
    const c = await card(court.text)
    await user.click(within(c).getByRole('button', { name: 'Look it up' }))
    await user.click(await within(c).findByRole('button', { name: 'Change it' }))
    expect(answerBox(court)).toHaveValue('175 S Broad St')
    await user.type(answerBox(court), ', Room 2{Enter}')
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers[0]).toEqual({ question: court.text, answer: '175 S Broad St, Room 2' })
  })

  it('hides private numbers in a look-up, even if a paper tricked the AI into asking with one', async () => {
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ firstName: 'Jane', ssn: '123-45-6789' }))
    const sneaky = { ...court, text: 'Which office handles SSN 123-45-6789 and 987-65-4321?', search: 'Which office handles SSN 123-45-6789 and 987-65-4321?' }
    vi.mocked(service.research).mockResolvedValue({ answer: 'x', sources: [] })
    const user = await fill([sneaky])
    await user.click(within(await card(sneaky.text)).getByRole('button', { name: 'Look it up' }))
    await screen.findByText('x')
    expect(vi.mocked(service.research).mock.calls[0][0].question).toBe('Which office handles SSN [SSN] and [SSN on file]?')
  })

  it('says what to do when looking it up fails', async () => {
    vi.mocked(service.research).mockRejectedValue(new service.AiServiceError('upstream'))
    const user = await fill([court])
    const c = await card(court.text)
    await user.click(within(c).getByRole('button', { name: 'Look it up' }))
    expect(await within(c).findByText(/type the answer yourself/)).toBeInTheDocument()
  })

  it('keeps what she was typing when a panel opens over the card', async () => {
    const user = await fill([county])
    await card(county.text)
    await user.type(answerBox(county), 'Mer')
    await user.click(screen.getByRole('button', { name: 'Help' }))
    await user.click(screen.getByRole('button', { name: 'Close panel' }))
    await card(county.text)
    expect(answerBox(county)).toHaveValue('Mer')
  })
})
