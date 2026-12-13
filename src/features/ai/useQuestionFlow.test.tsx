import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as service from '../../shared/aiService'
import * as facts from '../../shared/factStore'
import * as describe_ from './describeFields'
import type { AiField } from './describeFields'
import { statusLine } from '../../shared/fieldStatus'
import { reply, seen, setup } from './aiFill.testUtils'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 2 }), destroy: () => {} }),
}))
vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn(), research: vi.fn() }))
vi.mock('../../shared/factStore', async orig => ({ ...(await orig()), listFacts: vi.fn(), addFacts: vi.fn() }))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))

const fields: AiField[] = [
  { name: 'name', type: 'text', page: 1, label: 'Full name', section: 'About you' },
  { name: 'phone', type: 'text', page: 1, label: 'Phone', section: 'About you' },
  { name: 'kid', type: 'text', page: 2, label: 'Child name', section: 'Your children' },
  { name: 'school', type: 'text', page: 2, label: 'School', section: 'Your children' },
  { name: 'court', type: 'text', page: 2, label: 'Court', section: 'The court' },
]
const ask = (id: string, text: string, boxes: string[]) => ({ id, text, fields: boxes, help: '', researchable: false })
const kid = ask('q1', "What is your child's name?", ['kid'])
const phone = ask('q2', 'What is your phone number?', ['phone'])
const school = ask('q3', 'Which school does your child go to?', ['school'])
const court = ask('q4', 'Which court is your case in?', ['court'])

const card = (name: string) => screen.findByRole('region', { name })
const answerBox = (q: { text: string }) => screen.getByRole('textbox', { name: `Answer: ${q.text}` })
const save = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Save' }))

async function fill() {
  const user = userEvent.setup()
  setup()
  await user.click(await screen.findByRole('button', { name: 'Fill' }))
  return user
}

describe('questions one at a time', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(facts.listFacts).mockResolvedValue([])
    vi.mocked(facts.addFacts).mockImplementation(async list => list.map((f, i) => ({ ...f, id: `new${i}` })))
    vi.mocked(service.fillForm).mockReset()
      .mockResolvedValueOnce(reply({ values: { name: 'Jane' }, questions: [court, kid, phone, school] }))
      .mockResolvedValueOnce(reply({ values: { phone: '555' }, sources: { phone: 'answer' } }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('shows one card at a time, with answers to check first, then questions part by part in reading order', async () => {
    const user = await fill()
    const check = await card('Full name')
    expect(within(check).getByText('Jane')).toBeInTheDocument()
    expect(screen.getAllByRole('region')).toHaveLength(1)
    await user.click(within(check).getByRole('button', { name: 'Use this: Full name' }))
    expect(seen.doc?.status.name).toEqual({ kind: 'filled', source: { kind: 'guess' } })
    const first = await card(phone.text)
    expect(within(first).getByText('Part 1 of 3 · About you · 1 question')).toBeInTheDocument()
    expect(screen.getAllByRole('region')).toHaveLength(1)
  })

  it('says "Part 1 done." at a new part, and sends every answer together after the last one', async () => {
    const user = await fill()
    await user.click(within(await card('Full name')).getByRole('button', { name: "I don't know" }))
    await card(phone.text)
    await user.type(answerBox(phone), '555')
    await save(user)
    await card(kid.text)
    expect(screen.getByText('Part 1 done.')).toBeInTheDocument()
    expect(screen.getByText('Part 2 of 3 · Your children · 2 questions')).toBeInTheDocument()
    expect(service.fillForm).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: "I don't know" }))
    await user.click(within(await card(school.text)).getByRole('button', { name: "I don't know" }))
    await user.click(within(await card(court.text)).getByRole('button', { name: "I don't know" }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers).toEqual([
      { question: court.text, answer: "I don't know" },
      { question: kid.text, answer: "I don't know" },
      { question: phone.text, answer: '555' },
      { question: school.text, answer: "I don't know" },
    ])
    await waitFor(() => expect(seen.fields.phone).toBe('555'))
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it("I'll find it later marks the box later right away and goes on to the next question", async () => {
    vi.mocked(service.fillForm).mockReset().mockResolvedValueOnce(reply({ questions: [phone, court] }))
    const user = await fill()
    await user.click(within(await card(phone.text)).getByRole('button', { name: "I'll find it later" }))
    expect(seen.doc?.laterFields).toEqual(['phone'])
    expect(await card(court.text)).toBeInTheDocument()
  })

  it('a Later pill reopens its question, and her answer goes to the AI', async () => {
    vi.mocked(service.fillForm).mockReset()
      .mockResolvedValueOnce(reply({ questions: [phone] }))
      .mockResolvedValueOnce(reply({ values: { phone: '555' }, sources: { phone: 'answer' } }))
    const user = await fill()
    await user.click(within(await card(phone.text)).getByRole('button', { name: "I'll find it later" }))
    await waitFor(() => expect(screen.queryByRole('region')).not.toBeInTheDocument())
    expect(service.fillForm).toHaveBeenCalledTimes(1)
    act(() => seen.questions!.open('phone'))
    await card(phone.text)
    expect(answerBox(phone)).toHaveValue('')
    await user.type(answerBox(phone), '555')
    await save(user)
    await waitFor(() => expect(seen.fields.phone).toBe('555'))
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers).toEqual([{ question: phone.text, answer: '555' }])
    expect(seen.doc?.laterFields).toEqual([])
  })

  it('opening a box from the paper shows its question, even after the card was closed', async () => {
    const user = await fill()
    await card('Full name')
    await user.click(screen.getByRole('button', { name: 'Close question' }))
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
    act(() => seen.questions!.open('school'))
    expect(await card(school.text)).toBeInTheDocument()
    expect(seen.questions!.active).toBe('school')
  })

  it('holds the question back while a panel is open, and shows it again after', async () => {
    const user = await fill()
    await card('Full name')
    await user.click(screen.getByRole('button', { name: 'Help' }))
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close panel' }))
    expect(await card('Full name')).toBeInTheDocument()
  })

  it('Fill goes on with the questions after she closed the card, without asking the AI again', async () => {
    const user = await fill()
    await user.click(within(await card('Full name')).getByRole('button', { name: "I don't know" }))
    await user.click(within(await card(phone.text)).getByRole('button', { name: 'Close question' }))
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    expect(await card(phone.text)).toBeInTheDocument()
    expect(service.fillForm).toHaveBeenCalledTimes(1)
  })

  it('Change it on a check puts the cursor in its box on the paper', async () => {
    const box = document.createElement('input')
    box.dataset.field = 'name'
    box.value = 'Jane'
    document.body.append(box)
    const user = await fill()
    await user.click(within(await card('Full name')).getByRole('button', { name: 'Change it: Full name' }))
    expect(box).toHaveFocus()
    box.remove()
  })

  it('at the end says how many boxes are left for later', async () => {
    vi.mocked(service.fillForm).mockReset().mockResolvedValueOnce(reply({ questions: [phone, court] }))
    const user = await fill()
    await user.click(within(await card(phone.text)).getByRole('button', { name: "I'll find it later" }))
    await user.click(within(await card(court.text)).getByRole('button', { name: "I'll find it later" }))
    expect(await screen.findByText('Done for now. 2 boxes are left for later.')).toBeInTheDocument()
    expect(service.fillForm).toHaveBeenCalledTimes(1)
  })

  it('does not remember a "Not for me" box as asked', async () => {
    vi.mocked(service.fillForm).mockReset().mockResolvedValueOnce(reply({ questions: [phone] })).mockResolvedValueOnce(reply())
    const user = await fill()
    await user.click(within(await card(phone.text)).getByRole('button', { name: 'Not for me' }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    expect(seen.doc?.askedFields).toEqual([])
  })

  it('names each empty box by the question asked, so the still-empty list makes sense', async () => {
    const both = ask('q5', 'When was the judgment dated?', ['kid', 'school'])
    vi.mocked(service.fillForm).mockReset().mockResolvedValueOnce(reply({ questions: [phone, both] })).mockResolvedValueOnce(reply())
    const user = await fill()
    await user.click(within(await card(phone.text)).getByRole('button', { name: "I don't know" }))
    await user.click(within(await card(both.text)).getByRole('button', { name: "I don't know" }))
    await waitFor(() => expect(seen.doc?.askedFields).toHaveLength(3))
    expect(seen.doc?.askedFields.map(b => b.label)).toEqual([
      phone.text, 'When was the judgment dated? (box 1 of 2)', 'When was the judgment dated? (box 2 of 2)',
    ])
  })

  it('a question from her note (a maiden name) is answered in the card, and the box says "You told us this"', async () => {
    const maiden = ask('q6', 'What was your last name before you married?', ['phone'])
    vi.mocked(service.fillForm).mockReset()
      .mockResolvedValueOnce(reply({ questions: [maiden] }))
      .mockResolvedValueOnce(reply({ values: { phone: 'Smith' }, sources: { phone: 'answer' } }))
    const user = await fill()
    await user.type(within(await card(maiden.text)).getByRole('textbox', { name: `Answer: ${maiden.text}` }), 'Smith')
    await save(user)
    await waitFor(() => expect(seen.fields.phone).toBe('Smith'))
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers).toEqual([{ question: maiden.text, answer: 'Smith' }])
    expect(statusLine(seen.doc?.status.phone)).toBe('You told us this')
  })
})
