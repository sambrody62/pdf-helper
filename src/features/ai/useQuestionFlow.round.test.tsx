import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as service from '../../shared/aiService'
import * as facts from '../../shared/factStore'
import * as describe_ from './describeFields'
import type { AiField } from './describeFields'
import { reply, seen, setup } from './aiFill.testUtils'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 2 }), destroy: () => {} }),
}))
vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn(), research: vi.fn() }))
vi.mock('../../shared/factStore', async orig => ({ ...(await orig()), listFacts: vi.fn(), addFacts: vi.fn() }))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))

const fields: AiField[] = [
  { name: 'name', type: 'text', page: 1, label: '1 Full name', section: 'About you' },
  { name: 'phone', type: 'text', page: 1, label: 'Phone', section: 'About you' },
  { name: 'court', type: 'text', page: 2, label: 'Court', section: 'The court' },
]
const ask = (id: string, text: string, boxes: string[]) => ({ id, text, fields: boxes, help: '', researchable: false })
const phone = ask('q2', 'What is your phone number?', ['phone'])
const court = ask('q4', 'Which court is your case in?', ['court'])

const card = (name: string) => screen.findByRole('region', { name })
const noCard = () => waitFor(() => expect(screen.queryByRole('region')).not.toBeInTheDocument())
const answerBox = (q: { text: string }) => screen.getByRole('textbox', { name: `Answer: ${q.text}` })
const answers = (call: number) => vi.mocked(service.fillForm).mock.calls[call][0].answers
const fillButton = () => screen.findByRole('button', { name: 'Fill' })

async function fill() {
  const user = userEvent.setup()
  setup()
  await user.click(await fillButton())
  return user
}

/** She leaves the round's only question for later, so the round ends with no AI call. */
async function laterOn(user: ReturnType<typeof userEvent.setup>, q: { text: string }) {
  await user.click(within(await card(q.text)).getByRole('button', { name: "I'll find it later" }))
  await noCard()
}

describe('question rounds', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(facts.listFacts).mockResolvedValue([])
    vi.mocked(facts.addFacts).mockReset().mockImplementation(async list => list.map((f, i) => ({ ...f, id: `new${i}` })))
    vi.mocked(service.fillForm).mockReset()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('when sending her answers fails, Fill sends them again', async () => {
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ questions: [phone] }))
      .mockRejectedValueOnce(new service.AiServiceError('busy')).mockResolvedValueOnce(reply())
    const user = await fill()
    await card(phone.text)
    await user.type(answerBox(phone), '555')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The AI is busy. Wait a minute and try again.')).toBeInTheDocument()
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
    await user.click(await fillButton())
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(3))
    expect(answers(2)).toEqual([{ question: phone.text, answer: '555' }])
  })

  it("That's all for now sends what she answered in one last round, then ends", async () => {
    const pick = { ...ask('q9', 'Who is filing?', ['name']), choices: ['Me', 'My lawyer'] }
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ questions: [pick, phone, court] }))
      .mockResolvedValueOnce(reply({ values: { phone: '555' }, sources: { phone: 'answer' }, questions: [court] }))
    const user = await fill()
    await user.click(within(await card(pick.text)).getByRole('button', { name: 'Me' }))
    await card(phone.text)
    await user.type(answerBox(phone), '555')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(within(await card(court.text)).getByRole('button', { name: "That's all for now" }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(answers(1)).toEqual([{ question: pick.text, answer: 'Me' }, { question: phone.text, answer: '555' }])
    await waitFor(() => expect(seen.fields.phone).toBe('555'))
    await noCard()
    // The choice and the typed answer were each kept once, when she gave them.
    expect(facts.addFacts).toHaveBeenCalledTimes(2)
  })

  it('a reopened question whose answer failed to send is sent again by the next Fill', async () => {
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ questions: [phone] }))
      .mockRejectedValueOnce(new service.AiServiceError('busy')).mockResolvedValueOnce(reply())
    const user = await fill()
    await laterOn(user, phone)
    act(() => seen.questions!.open('phone'))
    await user.type(answerBox(phone), '555')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The AI is busy. Wait a minute and try again.')).toBeInTheDocument()
    await user.click(await fillButton())
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(3))
    expect(answers(2)).toEqual([{ question: phone.text, answer: '555' }])
  })

  it("That's all for now ends the round, and the next Fill starts fresh", async () => {
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ questions: [phone, court] })).mockResolvedValueOnce(reply())
    const user = await fill()
    await user.click(within(await card(phone.text)).getByRole('button', { name: "That's all for now" }))
    await noCard()
    expect(service.fillForm).toHaveBeenCalledTimes(1)
    await user.click(await fillButton())
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(answers(1)).toEqual([])
  })

  it('Save keeps her typed answer for next time right away, and only once', async () => {
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ questions: [phone, court] })).mockResolvedValueOnce(reply())
    const user = await fill()
    await card(phone.text)
    await user.type(answerBox(phone), '555')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(facts.addFacts).toHaveBeenCalledTimes(1))
    expect(vi.mocked(facts.addFacts).mock.calls[0][0]).toEqual([expect.objectContaining({ text: `${phone.text} 555` })])
    await user.click(within(await card(court.text)).getByRole('button', { name: "I don't know" }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(facts.addFacts).toHaveBeenCalledTimes(1)
  })

  it('a reopened question she answered never comes back with a later one', async () => {
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ questions: [phone] }))
      .mockResolvedValueOnce(reply({ values: { phone: '555' }, sources: { phone: 'answer' }, questions: [court] }))
    const user = await fill()
    await laterOn(user, phone)
    act(() => seen.questions!.open('phone'))
    await user.type(answerBox(phone), '555')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await laterOn(user, court)
    act(() => seen.questions!.open('court'))
    await user.click(within(await card(court.text)).getByRole('button', { name: "I don't know" }))
    await noCard()
    expect(screen.queryByText(phone.text)).not.toBeInTheDocument()
  })

  it('a new PDF forgets the questions left for later on the old one', async () => {
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ questions: [phone] }))
    const user = await fill()
    await laterOn(user, phone)
    act(() => seen.dispatch({ type: 'open', name: 'b.pdf', bytes: new Uint8Array([2]), pageCount: 1 }))
    act(() => seen.questions!.open('phone'))
    await noCard()
  })

  it("on a reopened question, I don't know clears the Later pill without asking the AI", async () => {
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ questions: [phone] }))
    const user = await fill()
    await laterOn(user, phone)
    act(() => seen.questions!.open('phone'))
    await user.click(within(await card(phone.text)).getByRole('button', { name: "I don't know" }))
    await noCard()
    expect(seen.doc?.laterFields).toEqual([])
    expect(service.fillForm).toHaveBeenCalledTimes(1)
  })

  it('on a reopened question, Not for me clears the Later pill without asking the AI', async () => {
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ questions: [phone] }))
    const user = await fill()
    await laterOn(user, phone)
    act(() => seen.questions!.open('phone'))
    await user.click(within(await card(phone.text)).getByRole('button', { name: 'Not for me' }))
    await noCard()
    expect(seen.doc?.laterFields).toEqual([])
    expect(service.fillForm).toHaveBeenCalledTimes(1)
  })

  it('skips a question whose box she filled on the paper, and sends her words as its answer', async () => {
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ questions: [phone, court] })).mockResolvedValueOnce(reply())
    const user = await fill()
    await card(phone.text)
    act(() => seen.dispatch({ type: 'setField', name: 'phone', value: '555' }))
    await user.click(within(await card(court.text)).getByRole('button', { name: "I don't know" }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(answers(1)).toEqual([{ question: phone.text, answer: '555' }, { question: court.text, answer: "I don't know" }])
  })

  it('a look-up that comes back after she answered does not undo her answer', async () => {
    let found: (r: service.ResearchResponse) => void = () => {}
    vi.mocked(service.research).mockReturnValue(new Promise(go => { found = go }))
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ questions: [{ ...phone, researchable: true }, court] })).mockResolvedValueOnce(reply())
    const user = await fill()
    await user.click(within(await card(phone.text)).getByRole('button', { name: 'Look it up' }))
    await user.click(screen.getByRole('button', { name: "I don't know" }))
    await card(court.text)
    await act(async () => found({ answer: '609', sources: [] }))
    await user.click(screen.getByRole('button', { name: "I don't know" }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(answers(1)).toEqual([{ question: phone.text, answer: "I don't know" }, { question: court.text, answer: "I don't know" }])
  })

  it('names a check card by its box without the line number, and drops "to check first" once checks are done', async () => {
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ values: { name: 'Jane' }, questions: [phone] }))
    const user = await fill()
    const check = await card('Full name')
    expect(screen.getByText('1 question to answer, part by part. 1 answer to check first.')).toBeInTheDocument()
    await user.click(within(check).getByRole('button', { name: 'Use this: Full name' }))
    await card(phone.text)
    expect(await screen.findByText('1 question to answer, part by part.')).toBeInTheDocument()
  })
})
