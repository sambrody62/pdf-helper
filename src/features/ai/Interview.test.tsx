import { describe, it, expect, beforeEach, vi } from 'vitest'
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
const court = { id: 'q2', text: "What is the court's address?", fields: ['state'], help: 'Where the court building is.', researchable: true, search: 'Address of the Dane County Courthouse, Madison, Wisconsin' }

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  setup()
  await user.click(await screen.findByRole('button', { name: 'Fill' }))
  return screen.findByRole('group', { name: county.text })
}

describe('Fill questions', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(facts.listFacts).mockResolvedValue([])
    vi.mocked(facts.addFacts).mockImplementation(async list => list.map((f, i) => ({ ...f, id: `new${i}` })))
    vi.mocked(service.research).mockReset()
    vi.mocked(service.fillForm).mockReset()
      .mockResolvedValueOnce(reply({ values: { name: 'Jane' }, sources: { name: 'details' }, questions: [county, court] }))
      .mockResolvedValueOnce(reply({ values: { name: 'Jane', county: 'Mercer' }, sources: { name: 'details', county: 'answer' } }))
  })

  it('asks the missing questions in plain words and says how many are left', async () => {
    const user = userEvent.setup()
    await open(user)
    expect(screen.getByText('2 questions left')).toBeInTheDocument()
    await user.type(screen.getByRole('textbox', { name: `Answer: ${county.text}` }), 'Mercer')
    expect(screen.getByText('1 question left')).toBeInTheDocument()
  })

  it('explains what a box asks for when she taps What does this mean?', async () => {
    const user = userEvent.setup()
    const card = await open(user)
    expect(screen.queryByText(county.help)).not.toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: 'What does this mean?' }))
    expect(screen.getByText(county.help)).toBeInTheDocument()
    expect(within(card).getByText(/not legal advice/i)).toBeInTheDocument()
  })

  it('moves the card up so the whole help shows, never cut off below the panel', async () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    const user = userEvent.setup()
    const card = await open(user)
    scroll.mockClear()
    await user.click(within(card).getByRole('button', { name: 'What does this mean?' }))
    const help = screen.getByText(county.help)
    expect(scroll.mock.contexts).toEqual([card, help])
    expect(scroll.mock.calls).toEqual([[{ block: 'nearest' }], [{ block: 'nearest' }]])
  })

  it('when the questions arrive, the keyboard goes to their heading', async () => {
    const user = userEvent.setup()
    await open(user)
    await waitFor(() => expect(screen.getByRole('heading', { name: 'A few questions' })).toHaveFocus())
  })

  it('moves focus to the new questions after Next, so the keyboard is not lost', async () => {
    const pets = { id: 'q1', text: 'Do you have any pets?', fields: ['county'], help: '', researchable: false }
    vi.mocked(service.fillForm).mockReset()
      .mockResolvedValueOnce(reply({ questions: [county] }))
      .mockResolvedValueOnce(reply({ questions: [pets] }))
    const user = userEvent.setup()
    await open(user)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await screen.findByRole('group', { name: pets.text })
    await waitFor(() => expect(screen.getByRole('heading', { name: 'A few questions' })).toHaveFocus())
  })

  it('says so when there is nothing new after That\'s all, and keeps the keyboard in the panel', async () => {
    vi.mocked(service.fillForm).mockReset().mockResolvedValueOnce(reply({ questions: [county] }))
    const user = userEvent.setup()
    await open(user)
    await user.click(screen.getByRole('button', { name: "That's all" }))
    expect(await screen.findByText('Nothing new to fill. Tap the paper to add more.')).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Fill' })).toContainElement(document.activeElement as HTMLElement)
  })

  it('sends her answers back, saves what she told us, and fills more', async () => {
    const user = userEvent.setup()
    await open(user)
    await user.type(screen.getByRole('textbox', { name: `Answer: ${county.text}` }), 'Mercer')
    const second = screen.getByRole('group', { name: court.text })
    await user.click(within(second).getByRole('button', { name: 'Not for me' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(seen.fields.county).toBe('Mercer'))
    expect(seen.doc?.status.county).toEqual({ kind: 'filled', source: { kind: 'answer' } })
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers).toEqual([
      { question: county.text, answer: 'Mercer' },
      { question: court.text, answer: 'Not for me' },
    ])
    expect(facts.addFacts).toHaveBeenCalledWith([{ docId: null, text: `${county.text} Mercer`, source: 'You told us', edited: false }])
    expect(facts.addFacts).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('group', { name: county.text })).not.toBeInTheDocument()
  })

  it('never sends a private number she types as an answer', async () => {
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ firstName: 'Jane', ssn: '123-45-6789' }))
    const user = userEvent.setup()
    await open(user)
    await user.type(screen.getByRole('textbox', { name: `Answer: ${county.text}` }), 'Mercer, my SSN is 123456789')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    const sent = vi.mocked(service.fillForm).mock.calls[1][0]
    expect(JSON.stringify(sent)).not.toContain('123456789')
    expect(sent.answers[0]).toEqual({ question: county.text, answer: 'Mercer, my SSN is [SSN]' })
  })

  it('starts each new question empty, even when the service reuses its id', async () => {
    const pets = { id: 'q1', text: 'Do you have any pets?', fields: ['county'], help: '', researchable: false }
    vi.mocked(service.fillForm).mockReset()
      .mockResolvedValueOnce(reply({ questions: [county] }))
      .mockResolvedValueOnce(reply({ questions: [pets] }))
    const user = userEvent.setup()
    await open(user)
    await user.type(screen.getByRole('textbox', { name: `Answer: ${county.text}` }), 'Mercer')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('textbox', { name: `Answer: ${pets.text}` })).toHaveValue('')
    expect(screen.getByText('1 question left')).toBeInTheDocument()
  })

  it('sends "I don\'t know" for a question she can\'t answer', async () => {
    const user = userEvent.setup()
    const card = await open(user)
    await user.click(within(card).getByRole('button', { name: "I don't know" }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers[0]).toEqual({ question: county.text, answer: "I don't know" })
  })

  it('stops asking when she presses That\'s all', async () => {
    const user = userEvent.setup()
    await open(user)
    await user.click(screen.getByRole('button', { name: "That's all" }))
    expect(screen.queryByRole('group', { name: county.text })).not.toBeInTheDocument()
    expect(seen.doc?.status.name).toMatchObject({ kind: 'review', value: 'Jane' })
    expect(service.fillForm).toHaveBeenCalledTimes(1)
  })

  it('offers Look it up only for public facts, and shows the result unticked with its sources', async () => {
    vi.mocked(service.research).mockResolvedValue({ answer: '175 S Broad St, Trenton', sources: [{ title: 'NJ Courts', url: 'https://njcourts.gov/x' }] })
    const user = userEvent.setup()
    const card = await open(user)
    expect(within(card).queryByRole('button', { name: 'Look it up' })).not.toBeInTheDocument()
    const second = screen.getByRole('group', { name: court.text })
    await user.click(within(second).getByRole('button', { name: 'Look it up' }))
    expect(await within(second).findByText('175 S Broad St, Trenton')).toBeInTheDocument()
    expect(within(second).getByText('Looked up online. It can be wrong — check it.')).toBeInTheDocument()
    expect(within(second).getByRole('link', { name: 'NJ Courts' })).toHaveAttribute('href', 'https://njcourts.gov/x')
    const use = within(second).getByRole('checkbox', { name: 'Use this answer' })
    expect(use).not.toBeChecked()
    expect(vi.mocked(service.research).mock.calls[0][0]).toMatchObject({ question: court.search })
    await user.click(use)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers[1]).toEqual({ question: court.text, answer: '175 S Broad St, Trenton' })
  })

  it('uses the looked-up answer once she ticks it, even if she had picked I don\'t know', async () => {
    vi.mocked(service.research).mockResolvedValue({ answer: '175 S Broad St', sources: [] })
    const user = userEvent.setup()
    await open(user)
    const second = screen.getByRole('group', { name: court.text })
    await user.click(within(second).getByRole('button', { name: "I don't know" }))
    await user.click(within(second).getByRole('button', { name: 'Look it up' }))
    await user.click(await within(second).findByRole('checkbox', { name: 'Use this answer' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers[1]).toEqual({ question: court.text, answer: '175 S Broad St' })
  })

  it('hides private numbers in a look-up, even if a paper tricked the AI into asking with one', async () => {
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ firstName: 'Jane', ssn: '123-45-6789' }))
    const sneaky = { ...court, text: 'Which office handles SSN 123-45-6789 and 987-65-4321?', search: 'Which office handles SSN 123-45-6789 and 987-65-4321?' }
    vi.mocked(service.fillForm).mockReset().mockResolvedValueOnce(reply({ questions: [county, sneaky] }))
    vi.mocked(service.research).mockResolvedValue({ answer: 'x', sources: [] })
    const user = userEvent.setup()
    await open(user)
    await user.click(within(screen.getByRole('group', { name: sneaky.text })).getByRole('button', { name: 'Look it up' }))
    await screen.findByText('x')
    expect(vi.mocked(service.research).mock.calls[0][0].question).toBe('Which office handles SSN [SSN] and [SSN on file]?')
  })

  it('says what to do when looking it up fails', async () => {
    vi.mocked(service.research).mockRejectedValue(new service.AiServiceError('upstream'))
    const user = userEvent.setup()
    await open(user)
    const second = screen.getByRole('group', { name: court.text })
    await user.click(within(second).getByRole('button', { name: 'Look it up' }))
    expect(await within(second).findByText(/type the answer yourself/)).toBeInTheDocument()
  })

  it('shows the related box on the page while a question is in use', async () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    const box = document.createElement('input')
    box.dataset.field = 'county'
    document.body.append(box)
    const user = userEvent.setup()
    await open(user)
    await user.click(screen.getByRole('textbox', { name: `Answer: ${county.text}` }))
    expect(box).toHaveClass('ai-highlight')
    expect(scroll).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Close panel' }))
    expect(box).not.toHaveClass('ai-highlight')
    box.remove()
  })
})
