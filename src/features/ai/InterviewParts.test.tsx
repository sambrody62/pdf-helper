import { describe, it, expect, beforeEach, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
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

const open = async () => {
  const user = userEvent.setup()
  setup()
  await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
  await screen.findByRole('heading', { name: 'A few questions' })
  return user
}

describe('Fill with AI questions, one part at a time', () => {
  beforeEach(() => {
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(facts.listFacts).mockResolvedValue([])
    vi.mocked(facts.addFacts).mockImplementation(async list => list.map((f, i) => ({ ...f, id: `new${i}` })))
    vi.mocked(service.fillForm).mockReset()
      .mockResolvedValueOnce(reply({ values: { name: 'Jane' }, questions: [court, kid, phone, school] }))
      .mockResolvedValueOnce(reply({ values: { name: 'Jane', phone: '555' } }))
  })

  it('puts the sure answers in first, then asks one section at a time in reading order', async () => {
    const user = await open()
    expect(screen.getByRole('textbox', { name: 'Answer for Full name' })).toHaveValue('Jane')
    expect(screen.getByText('Part 1 of 3 · 1 question')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'About you' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: phone.text })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: kid.text })).not.toBeInTheDocument()
    await user.type(screen.getByRole('textbox', { name: `Answer: ${phone.text}` }), '555')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Part 1 done')).toBeInTheDocument()
    expect(screen.getByText('Part 2 of 3 · 2 questions')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your children' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: `Answer: ${kid.text}` })).toHaveFocus()
    expect(screen.getByRole('group', { name: school.text })).toBeInTheDocument()
    expect(service.fillForm).toHaveBeenCalledTimes(1)
  })

  it('sends every answer together after the last part', async () => {
    const user = await open()
    await user.type(screen.getByRole('textbox', { name: `Answer: ${phone.text}` }), '555')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Part 3 of 3 · 1 question')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await screen.findByRole('textbox', { name: 'Answer for Phone' })
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers).toEqual([
      { question: court.text, answer: "I don't know" },
      { question: kid.text, answer: "I don't know" },
      { question: phone.text, answer: '555' },
      { question: school.text, answer: "I don't know" },
    ])
  })

  it('sends nothing for "I\'ll find it later", marks the box, and does not ask about it again this time', async () => {
    vi.mocked(service.fillForm).mockReset()
      .mockResolvedValueOnce(reply({ questions: [phone, court] }))
      .mockResolvedValueOnce(reply({ values: { court: 'Dane County' }, questions: [{ ...phone, id: 'q9' }] }))
    const user = await open()
    await user.click(within(screen.getByRole('group', { name: phone.text })).getByRole('button', { name: "I'll find it later" }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.type(screen.getByRole('textbox', { name: `Answer: ${court.text}` }), 'Dane')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await screen.findByRole('textbox', { name: 'Answer for Court' })
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers).toEqual([{ question: court.text, answer: 'Dane' }])
    expect(screen.queryByRole('group', { name: phone.text })).not.toBeInTheDocument()
    expect(seen.doc?.laterFields).toEqual(['phone'])
  })

  it('does not ask the AI again when every question was left for later', async () => {
    vi.mocked(service.fillForm).mockReset().mockResolvedValueOnce(reply({ values: { name: 'Jane' }, questions: [phone] }))
    const user = await open()
    await user.click(screen.getByRole('button', { name: "I'll find it later" }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'A few questions' })).not.toBeInTheDocument())
    expect(service.fillForm).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Put these in' })).toBeEnabled()
    expect(seen.doc?.laterFields).toEqual(['phone'])
  })

  it('names each empty box by the question asked, so the list makes sense', async () => {
    const both = ask('q5', 'When was the judgment dated?', ['kid', 'school'])
    vi.mocked(service.fillForm).mockReset().mockResolvedValueOnce(reply({ values: { name: 'Jane' }, questions: [phone, both] }))
    const user = await open()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: "That's all" }))
    expect(seen.doc?.askedFields.map(b => b.label)).toEqual([
      phone.text, 'When was the judgment dated? (box 1 of 2)', 'When was the judgment dated? (box 2 of 2)',
    ])
    expect(seen.doc?.askedFields[0].pageId).toBe(seen.doc?.pages[0].id)
  })

  it('does not remember a "Not for me" box as asked, and clears an old later mark', async () => {
    vi.mocked(service.fillForm).mockReset()
      .mockResolvedValueOnce(reply({ questions: [phone] }))
      .mockResolvedValueOnce(reply({ questions: [phone] }))
    const user = await open()
    await user.click(screen.getByRole('button', { name: "I'll find it later" }))
    await user.click(screen.getByRole('button', { name: "That's all" }))
    expect(seen.doc?.laterFields).toEqual(['phone'])
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'Fill with AI' }))
    await user.click(await screen.findByRole('button', { name: 'Not for me' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(seen.doc?.laterFields).toEqual([]))
    expect(seen.doc?.askedFields.map(b => b.name)).toEqual(['phone'])
  })
})
