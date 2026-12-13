import { describe, it, expect, beforeEach, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as service from '../../shared/aiService'
import { AiServiceError } from '../../shared/aiService'
import * as facts from '../../shared/factStore'
import * as describe_ from './describeFields'
import { fields, reply, seen, setup } from './aiFill.testUtils'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 2 }), destroy: () => {} }),
}))
vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn(), research: vi.fn() }))
vi.mock('../../shared/factStore', async orig => ({ ...(await orig()), listFacts: vi.fn(), addFacts: vi.fn() }))
vi.mock('../../shared/AccessCodeDialog', () => ({
  AccessCodeDialog: ({ onDone, onCancel }: { onDone: (code: string) => void; onCancel: () => void }) =>
    <div role="dialog" aria-label="Access code"><button onClick={() => onDone('c')}>Code ok</button><button onClick={onCancel}>No code</button></div>,
}))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))
const saved = vi.hoisted(() => ({ values: {} as Record<string, string | boolean> }))
vi.mock('../../shared/useFormFields', async orig => ({ ...(await orig()), useFormValues: () => saved.values }))

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  setup()
  await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
}

describe('AiFillButton', () => {
  beforeEach(() => {
    localStorage.clear()
    saved.values = {}
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ firstName: 'Jane', ssn: '123-45-6789' }))
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(facts.listFacts).mockResolvedValue([{ id: 'k1', docId: 'd1', page: 2, edited: false, text: 'Case number: 2025FA1', source: 'Court letter' }])
    vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply({
      values: { name: 'Jane', agree: true, state: 'ny', ssn: '[SSN]' },
      sources: { name: 'details', agree: 'answer', state: 'k1' },
    }))
  })

  it('is always in the toolbar', async () => {
    setup()
    expect(await screen.findByRole('button', { name: 'Fill with AI' })).toBeInTheDocument()
  })

  it('sends details with placeholders for private numbers, plus her saved facts', async () => {
    const user = userEvent.setup()
    await open(user)
    await screen.findByRole('textbox', { name: 'Answer for Full name' })
    const body = vi.mocked(service.fillForm).mock.calls[0][0]
    expect(body.details).toMatchObject({ name: 'Jane', ssn: '[SSN]' })
    expect(JSON.stringify(body)).not.toContain('6789')
    expect(body.facts).toEqual([{ id: 'k1', text: 'Case number: 2025FA1', source: 'Court letter' }])
    expect(body.answers).toEqual([])
  })

  it('hides private numbers inside saved facts before they are sent', async () => {
    vi.mocked(facts.listFacts).mockResolvedValue([
      { id: 'k1', docId: null, edited: true, text: 'My SSN is 123 45 6789', source: 'You told us' },
      { id: 'k2', docId: 'd1', edited: false, text: 'Child SSN: 987-65-4321', source: 'Tax form 111-22-3333' },
    ])
    const user = userEvent.setup()
    await open(user)
    await screen.findByRole('textbox', { name: 'Answer for Full name' })
    const body = vi.mocked(service.fillForm).mock.calls[0][0]
    expect(body.facts).toEqual([
      { id: 'k1', text: 'My SSN is [SSN]', source: 'You told us' },
      { id: 'k2', text: 'Child SSN: [SSN on file]', source: 'Tax form [SSN on file]' },
    ])
  })

  it('shows where each answer came from, with its page', async () => {
    const user = userEvent.setup()
    await open(user)
    const row = (await screen.findByRole('checkbox', { name: 'Use: Full name' })).closest('li')!
    expect(within(row).getByText(/From your details\./)).toBeInTheDocument()
    expect(within(row).getByText(/page 1/)).toBeInTheDocument()
    const agree = screen.getByRole('checkbox', { name: 'Use: I agree' }).closest('li')!
    expect(within(agree).getByText(/You told us this\./)).toBeInTheDocument()
    const state = screen.getByRole('checkbox', { name: 'Use: State' }).closest('li')!
    expect(within(state).getByText(/From Court letter, page 2\./)).toBeInTheDocument()
  })

  it('puts the answers in, with her real number swapped back in on this device', async () => {
    const user = userEvent.setup()
    await open(user)
    await user.click(await screen.findByRole('checkbox', { name: 'Use: I agree' }))
    await user.click(screen.getByRole('button', { name: 'Put these in' }))
    expect(seen.fields).toEqual({ name: 'Jane', state: 'ny' })
    expect(seen.doc?.status.ssn).toEqual({ kind: 'review', value: '123-45-6789', source: { kind: 'guess' } })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('writes in answers backed by her data, with their source', async () => {
    const user = userEvent.setup()
    await open(user)
    await user.click(await screen.findByRole('button', { name: 'Put these in' }))
    expect(seen.doc?.status.name).toEqual({ kind: 'filled', source: { kind: 'details' } })
    expect(seen.doc?.status.state).toEqual({ kind: 'filled', source: { kind: 'paper', title: 'Court letter', page: 2 } })
  })

  it('leaves answers the AI was unsure of waiting for her check on the paper', async () => {
    vi.mocked(service.fillForm).mockResolvedValue(reply({ values: { name: 'Jane', state: 'ny' }, sources: { name: 'details', state: 'k1' }, unsure: ['state'] }))
    const user = userEvent.setup()
    await open(user)
    await user.click(await screen.findByRole('button', { name: 'Put these in' }))
    expect(seen.fields).toEqual({ name: 'Jane' })
    expect(seen.doc?.status.state).toMatchObject({ kind: 'review', value: 'ny' })
  })

  it('never writes over a box she typed herself, and leaves it out of the list', async () => {
    const user = userEvent.setup()
    setup([{ type: 'setField', name: 'name', value: 'Janet' }])
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    await screen.findByRole('checkbox', { name: 'Use: I agree' })
    expect(screen.queryByRole('checkbox', { name: 'Use: Full name' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Put these in' }))
    expect(seen.fields.name).toBe('Janet')
    expect(seen.doc?.status.name).toEqual({ kind: 'typed' })
  })

  it('leaves an answer already saved in the PDF alone: not listed, not written, not suggested', async () => {
    saved.values = { name: 'Janet Saved', agree: false }
    vi.mocked(service.fillForm).mockResolvedValue(reply({ values: { name: 'Jane', agree: true, state: 'ny' }, sources: { state: 'k1' }, unsure: ['name'] }))
    const user = userEvent.setup()
    await open(user)
    await screen.findByRole('checkbox', { name: 'Use: I agree' })
    expect(screen.queryByRole('checkbox', { name: 'Use: Full name' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Put these in' }))
    expect(seen.fields.name).toBeUndefined()
    expect(seen.doc?.status.name).toBeUndefined()
    expect(seen.doc?.status.agree).toMatchObject({ kind: 'review', value: true })
  })

  it('an answer she changed in the list goes in as hers', async () => {
    const user = userEvent.setup()
    await open(user)
    const name = await screen.findByRole('textbox', { name: 'Answer for Full name' })
    await user.clear(name)
    await user.type(name, 'Jane Q')
    await user.click(screen.getByRole('button', { name: 'Put these in' }))
    expect(seen.fields.name).toBe('Jane Q')
    expect(seen.doc?.status.name).toEqual({ kind: 'typed' })
  })

  it('asks for the access code first when there is none, then fills', async () => {
    vi.mocked(service.fillForm).mockRejectedValueOnce(new AiServiceError('code'))
    const user = userEvent.setup()
    await open(user)
    await user.click(await screen.findByRole('button', { name: 'Code ok' }))
    expect(await screen.findByRole('textbox', { name: 'Answer for Full name' })).toBeInTheDocument()
  })

  it('closes everything when she cancels the access code', async () => {
    vi.mocked(service.fillForm).mockRejectedValueOnce(new AiServiceError('code'))
    const user = userEvent.setup()
    await open(user)
    await user.click(await screen.findByRole('button', { name: 'No code' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('says so when the PDF has no boxes', async () => {
    vi.mocked(describe_.readAiFields).mockResolvedValue([{ name: 'total', type: 'text', page: 1, readOnly: true }])
    const user = userEvent.setup()
    await open(user)
    expect(await screen.findByText('This PDF has no boxes to fill. Use Type text instead.')).toBeInTheDocument()
    expect(service.fillForm).not.toHaveBeenCalled()
  })

  it('never shows a technical error from reading the PDF', async () => {
    vi.mocked(describe_.readAiFields).mockRejectedValue(new Error('bad XRef entry'))
    const user = userEvent.setup()
    await open(user)
    expect(await screen.findByText(/couldn't read the boxes on this PDF/)).toBeInTheDocument()
    expect(screen.queryByText(/XRef/)).not.toBeInTheDocument()
  })

  it('says to come back tomorrow when the daily limit is reached, with no Try again', async () => {
    vi.mocked(service.fillForm).mockRejectedValueOnce(new AiServiceError('cap'))
    const user = userEvent.setup()
    await open(user)
    expect(await screen.findByText(/Try again tomorrow/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('can try again after the AI fails', async () => {
    vi.mocked(service.fillForm).mockRejectedValueOnce(new AiServiceError('upstream'))
    const user = userEvent.setup()
    await open(user)
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('textbox', { name: 'Answer for Full name' })).toBeInTheDocument()
  })

  it('closing the window while the AI works cancels the request', async () => {
    vi.mocked(service.fillForm).mockReturnValue(new Promise(() => {}))
    const user = userEvent.setup()
    await open(user)
    await screen.findByText(/The AI is filling/)
    const signal = vi.mocked(service.fillForm).mock.calls[0][1]?.signal
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement)
    await user.keyboard('{Escape}')
    expect(signal?.aborted).toBe(true)
  })

  it('says when the AI found nothing and has no questions', async () => {
    vi.mocked(service.fillForm).mockResolvedValue(reply())
    const user = userEvent.setup()
    await open(user)
    expect(await screen.findByText(/didn't find anything to fill/)).toBeInTheDocument()
  })
})
