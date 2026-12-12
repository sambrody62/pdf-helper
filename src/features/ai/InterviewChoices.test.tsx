import { describe, it, expect, beforeEach, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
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

const side = {
  id: 'q1', text: 'Which side are you on in this case?', fields: ['county'], help: '', researchable: false,
  choices: ['Petitioner (I started the case)', 'Respondent (the other side started it)'],
}

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  setup()
  await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
  return screen.findByRole('group', { name: side.text })
}

describe('Fill with AI choice questions', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(facts.listFacts).mockResolvedValue([])
    vi.mocked(facts.addFacts).mockImplementation(async list => list.map((f, i) => ({ ...f, id: `new${i}` })))
    vi.mocked(service.fillForm).mockReset()
      .mockResolvedValueOnce(reply({ questions: [side] }))
      .mockResolvedValueOnce(reply({}))
  })

  it('shows each choice as a big button instead of a typing box', async () => {
    const user = userEvent.setup()
    const card = await open(user)
    for (const c of side.choices) expect(within(card).getByRole('button', { name: c })).toHaveAttribute('aria-pressed', 'false')
    expect(within(card).queryByRole('textbox')).not.toBeInTheDocument()
    expect(within(card).getByRole('button', { name: "I don't know" })).toBeInTheDocument()
  })

  it('sends the choice she taps as her answer', async () => {
    const user = userEvent.setup()
    const card = await open(user)
    await user.click(within(card).getByRole('button', { name: side.choices[1] }))
    expect(within(card).getByRole('button', { name: side.choices[1] })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('0 questions left')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers).toEqual([{ question: side.text, answer: side.choices[1] }])
  })

  it('lets her change her mind: tapping another choice, or "I don\'t know", replaces it', async () => {
    const user = userEvent.setup()
    const card = await open(user)
    await user.click(within(card).getByRole('button', { name: side.choices[0] }))
    await user.click(within(card).getByRole('button', { name: "I don't know" }))
    expect(within(card).getByRole('button', { name: side.choices[0] })).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers).toEqual([{ question: side.text, answer: "I don't know" }])
  })
})
