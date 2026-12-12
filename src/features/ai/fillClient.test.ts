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

  it('keeps the choices of a choice question, only when there are two or more words', async () => {
    const q = { id: '1', text: 'Which side?', fields: ['name'], help: '', researchable: false }
    vi.mocked(service.fillForm).mockResolvedValue(reply({
      questions: [{ ...q, choices: [' Petitioner ', 'Respondent', ''] }, { ...q, id: '2', choices: ['Only'] }],
    }))
    const out = await askForFill(input)
    expect(out.questions[0].choices).toEqual(['Petitioner', 'Respondent'])
    expect(out.questions[1]).not.toHaveProperty('choices')
  })

  it('keeps the section the service gave a question, when it gave one', async () => {
    const q = { id: '1', text: 'Q?', fields: ['name'], help: '', researchable: false }
    vi.mocked(service.fillForm).mockResolvedValue(reply({ questions: [{ ...q, section: ' Part 2 ' }, { ...q, id: '2', section: ' ' }] }))
    const out = await askForFill(input)
    expect(out.questions[0].section).toBe('Part 2')
    expect(out.questions[1]).not.toHaveProperty('section')
  })

  it('sends instructions and passages from her papers, cut down to what the service takes', async () => {
    vi.mocked(service.fillForm).mockResolvedValue(reply({}))
    const instructions = Array.from({ length: 45 }, (_, i) => ({ title: 'Help', text: 'a'.repeat(2000), page: i + 1 }))
    const excerpts = Array.from({ length: 25 }, (_, i) => ({ id: `x${i}`, text: 'b'.repeat(900), source: 'Order' }))
    await askForFill({ ...input, instructions, excerpts })
    const sent = vi.mocked(service.fillForm).mock.calls[0][0]
    expect(sent.instructions).toHaveLength(40)
    expect(sent.instructions![0]).toEqual({ title: 'Help', text: 'a'.repeat(1500), page: 1 })
    expect(sent.excerpts).toHaveLength(20)
    expect(sent.excerpts![0].text).toHaveLength(800)
  })

  it('cuts long paper and instruction titles to what the service takes, so a long file name never stops a fill', async () => {
    vi.mocked(service.fillForm).mockResolvedValue(reply({}))
    const long = 'n'.repeat(260)
    await askForFill({ ...input, instructions: [{ title: long, text: 'Use blue ink.', kind: 'note' }], excerpts: [{ id: 'x1', text: 'Rent $900', source: long }] })
    const sent = vi.mocked(service.fillForm).mock.calls[0][0]
    expect(sent.instructions![0].title).toHaveLength(200)
    expect(sent.instructions![0].kind).toBe('note')
    expect(sent.excerpts![0].source).toHaveLength(200)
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
