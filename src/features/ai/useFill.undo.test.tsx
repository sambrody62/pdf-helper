import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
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
const saved = vi.hoisted(() => ({ values: {} as Record<string, string | boolean> | null }))
vi.mock('../../shared/useFormFields', async orig => ({ ...(await orig()), useFormValues: () => saved.values }))

const DETAILS = JSON.stringify({ firstName: 'Jane', ssn: '123-45-6789' })
const QUESTION = { id: 'q1', text: 'What county do you live in?', fields: ['county'], help: '', researchable: false }

const fill = async (first: Parameters<typeof setup>[0] = []) => {
  const user = userEvent.setup()
  setup(first)
  await user.click(await screen.findByRole('button', { name: 'Fill' }))
  return user
}

describe('Fill: Undo for the last Fill', () => {
  beforeEach(() => {
    localStorage.clear()
    saved.values = {}
    localStorage.setItem('pdf-helper.my-details', DETAILS)
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(facts.listFacts).mockResolvedValue([{ id: 'k1', docId: 'd1', page: 2, edited: false, text: 'State: NY', source: 'Court letter' }])
    vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply({
      values: { county: 'Jane', ssn: '[SSN]', state: 'ny' }, sources: { county: 'details', ssn: 'details' },
    }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('the end message offers Undo; Undo takes back what Fill wrote and suggested and says Fill undone.', async () => {
    const user = await fill()
    await screen.findByText(/Check 2 answers/)
    expect(seen.fields).toMatchObject({ name: 'Jane', county: 'Jane' })
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('Fill undone.')).toBeInTheDocument()
    expect(seen.fields).toEqual({})
    expect(seen.doc?.status).toEqual({})
    expect(localStorage.getItem('pdf-helper.my-details')).toBe(DETAILS)
  })

  it('keeps a box she typed over after the Fill, and an answer saved in the PDF', async () => {
    saved.values = { agree: true }
    const user = await fill()
    await screen.findByText(/Check 2 answers/)
    act(() => seen.dispatch({ type: 'setField', name: 'county', value: 'Mercer' }))
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await screen.findByText('Fill undone.')
    expect(seen.fields).toEqual({ county: 'Mercer' })
    expect(seen.doc?.status).toEqual({ county: { kind: 'typed' } })
  })

  it('with questions waiting, Undo closes the question card and drops them', async () => {
    vi.mocked(service.fillForm).mockResolvedValue(reply({ values: { state: 'ny' }, questions: [QUESTION] }))
    const user = await fill()
    expect(await screen.findByText(/1 question to answer/)).toBeInTheDocument()
    await waitFor(() => expect(seen.questions?.showing).toBe(true))
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('Fill undone.')).toBeInTheDocument()
    expect(seen.questions?.showing).toBe(false)
    expect(seen.doc?.askedFields ?? []).toEqual([])
    expect(screen.getByRole('button', { name: 'Fill' })).toBeEnabled()
  })

  it('after Undo the cards stay closed until the next Fill, and Fill undone. stays the message', async () => {
    const zip = { id: 'q2', text: 'What is your zip code?', fields: ['state'], help: '', researchable: false }
    vi.mocked(service.fillForm).mockResolvedValue(reply({ values: { county: 'Jane' }, sources: { county: 'details' }, questions: [QUESTION, zip] }))
    const user = await fill()
    await screen.findByRole('region', { name: zip.text })
    await user.click(screen.getByRole('button', { name: "I don't know" }))
    await screen.findByRole('region', { name: QUESTION.text })
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('Fill undone.')).toBeInTheDocument()
    await new Promise(r => setTimeout(r, 50))
    expect(seen.questions?.showing).toBe(false)
    expect(screen.getByText('Fill undone.')).toBeInTheDocument()
    expect(Object.values(seen.doc?.status ?? {}).filter(st => st.kind === 'review')).toEqual([])
  })

  it('no Undo when the Fill wrote nothing', async () => {
    localStorage.removeItem('pdf-helper.my-details')
    vi.mocked(service.fillForm).mockResolvedValue(reply())
    await fill()
    expect(await screen.findByText('Nothing new to fill. Tap the paper to add more.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('pressing Fill again clears the last message and its Undo', async () => {
    const user = await fill()
    await screen.findByText(/Check 2 answers/)
    vi.mocked(service.fillForm).mockReturnValue(new Promise(() => {}))
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('after a save in the middle of a Fill, its end message offers no Undo', async () => {
    vi.mocked(service.fillForm).mockResolvedValue(reply({ questions: [QUESTION] }))
    const user = await fill()
    await screen.findByRole('region', { name: QUESTION.text })
    act(() => seen.dispatch({ type: 'markSaved', doc: seen.doc! }))
    await user.click(screen.getByRole('button', { name: "That's all for now" }))
    expect(await screen.findByText('All set. Sign when you’re ready.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('answers from her own replies stay after Undo; her sent replies go again with the next Fill', async () => {
    const zip = { id: 'q2', text: 'What is your zip code?', fields: ['county'], help: '', researchable: false }
    const which = { id: 'q3', text: 'Which state do you live in?', fields: ['state'], help: '', researchable: false }
    vi.mocked(facts.addFacts).mockImplementation(async list => list.map((f, i) => ({ ...f, id: `new${i}` })))
    vi.mocked(service.fillForm).mockReset()
      .mockResolvedValueOnce(reply({ questions: [zip] }))
      .mockResolvedValueOnce(reply({ values: { county: '10001' }, sources: { county: 'answer' }, questions: [which] }))
      .mockResolvedValue(reply({ questions: [which] }))
    const user = await fill()
    await user.type(within(await screen.findByRole('region', { name: zip.text })).getByRole('textbox'), '10001{Enter}')
    await user.type(within(await screen.findByRole('region', { name: which.text })).getByRole('textbox'), 'New')
    expect(seen.fields.county).toBe('10001')
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await screen.findByText('Fill undone.')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Fill' })).toHaveFocus())
    expect(seen.fields).toEqual({ county: '10001' })
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    await screen.findByRole('region', { name: which.text })
    expect(vi.mocked(service.fillForm).mock.lastCall![0].answers).toEqual([{ question: zip.text, answer: '10001' }])
  })

  it('an old Undo button does nothing once a new Fill began', async () => {
    const user = await fill()
    await screen.findByText(/Check 2 answers/)
    const undo = screen.getByRole('button', { name: 'Undo' })
    act(() => seen.dispatch({ type: 'fillBegin', id: 'another' }))
    await user.click(undo)
    expect(screen.queryByText('Fill undone.')).not.toBeInTheDocument()
    expect(seen.fields).toMatchObject({ name: 'Jane', county: 'Jane' })
  })
})
