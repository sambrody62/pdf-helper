import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as service from '../../shared/aiService'
import { AiServiceError } from '../../shared/aiService'
import type { AiField } from './describeFields'
import { askForFill, plainError } from './fillClient'

vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn() }))

const fields: AiField[] = [
  { name: 'name', type: 'text', page: 1, label: 'Full name' },
  { name: 'state', type: 'choice', page: 1, label: 'State', options: [{ value: 'nj', label: 'New Jersey' }] },
  { name: 'total', type: 'text', page: 1, label: 'Total', readOnly: true },
]
const input = { fields, details: { name: 'Jane' }, facts: [], answers: [] }
const reply = (p: Partial<service.FillResponse>): service.FillResponse => ({ values: {}, sources: {}, unsure: [], questions: [], ...p })

describe('askForFill', () => {
  beforeEach(() => vi.mocked(service.fillForm).mockReset())

  it('sends the boxes, details, facts and answers in the agreed shape', async () => {
    vi.mocked(service.fillForm).mockResolvedValue(reply({}))
    await askForFill({ ...input, answers: [{ question: 'County?', answer: 'Mercer' }] })
    expect(service.fillForm).toHaveBeenCalledWith(
      { fields, details: { name: 'Jane' }, facts: [], answers: [{ question: 'County?', answer: 'Mercer' }] },
      { signal: undefined },
    )
  })

  it('keeps only answers that fit a box, and turns a choice\'s words into its value', async () => {
    vi.mocked(service.fillForm).mockResolvedValue(reply({
      values: { name: 'Jane', state: 'New Jersey', total: '9', ghost: 'x', bad: 3 as unknown as string },
      sources: { name: 'details', state: 'f1', ghost: 'details' },
      unsure: ['state', 'ghost'],
    }))
    const out = await askForFill(input)
    expect(out.values).toEqual({ name: 'Jane', state: 'nj' })
    expect(out.sources).toEqual({ name: 'details', state: 'f1' })
    expect(out.unsure).toEqual(['state'])
  })

  it('reads a checkbox answer as ticked or not', async () => {
    const boxes: AiField[] = [{ name: 'a', type: 'checkbox', page: 1 }, { name: 'b', type: 'checkbox', page: 1 }, { name: 'c', type: 'checkbox', page: 1 }]
    vi.mocked(service.fillForm).mockResolvedValue(reply({ values: { a: true, b: 'false', c: 'maybe' } }))
    expect((await askForFill({ ...input, fields: boxes })).values).toEqual({ a: true, b: false })
  })

  it('keeps at most five well-formed questions, about known boxes only', async () => {
    const q = (id: string) => ({ id, text: `Q ${id}?`, fields: ['name', 'ghost'], help: 'h', researchable: false })
    vi.mocked(service.fillForm).mockResolvedValue(reply({
      questions: [q('1'), { id: '2' } as service.ServiceQuestion, q('3'), q('4'), q('5'), q('6'), q('7')],
    }))
    const out = await askForFill(input)
    expect(out.questions.map(x => x.id)).toEqual(['1', '3', '4', '5', '6'])
    expect(out.questions[0].fields).toEqual(['name'])
  })

  it('copes with a reply that is missing parts', async () => {
    vi.mocked(service.fillForm).mockResolvedValue({} as service.FillResponse)
    expect(await askForFill(input)).toEqual({ values: {}, sources: {}, unsure: [], questions: [] })
  })
})

describe('plainError', () => {
  it('says what to do next for each kind of problem', () => {
    expect(plainError(new AiServiceError('cap'))).toEqual({ text: expect.stringMatching(/tomorrow/), canRetry: false })
    expect(plainError(new AiServiceError('busy')).text).toMatch(/Wait a minute/)
    expect(plainError(new AiServiceError('too_big'))).toEqual({ text: expect.stringMatching(/too big/), canRetry: false })
    expect(plainError(new AiServiceError('offline')).text).toMatch(/internet/)
    expect(plainError(new Error('boom')).text).toMatch(/couldn't fill this form right now/)
  })
})
