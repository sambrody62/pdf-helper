import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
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
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))
const saved = vi.hoisted(() => ({ values: {} as Record<string, string | boolean> | null }))
vi.mock('../../shared/useFormFields', async orig => ({ ...(await orig()), useFormValues: () => saved.values }))

const fill = async (first: Parameters<typeof setup>[0] = []) => {
  const user = userEvent.setup()
  setup(first)
  await user.click(await screen.findByRole('button', { name: 'Fill' }))
  return user
}
const message = () => screen.getAllByRole('status').concat(screen.getAllByRole('alert')).map(r => r.textContent).join(' ')

describe('Fill: the AI part', () => {
  beforeEach(() => {
    localStorage.clear()
    saved.values = {}
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ firstName: 'Jane', ssn: '123-45-6789' }))
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(facts.listFacts).mockResolvedValue([{ id: 'k1', docId: 'd1', page: 2, edited: false, text: 'Case number: 2025FA1', source: 'Court letter' }])
    vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply({
      values: { name: 'Jane', agree: true, state: 'ny', ssn: '[SSN]', county: 'Jane' },
      sources: { name: 'details', agree: 'answer', state: 'k1', ssn: 'details', county: 'details' },
    }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('sends details with placeholders for private numbers, plus her saved facts', async () => {
    await fill()
    await waitFor(() => expect(service.fillForm).toHaveBeenCalled())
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
    await fill()
    await waitFor(() => expect(service.fillForm).toHaveBeenCalled())
    expect(vi.mocked(service.fillForm).mock.calls[0][0].facts).toEqual([
      { id: 'k1', text: 'My SSN is [SSN]', source: 'You told us' },
      { id: 'k2', text: 'Child SSN: [SSN on file]', source: 'Tax form [SSN on file]' },
    ])
  })

  it('writes in answers backed by her data with their source', async () => {
    await fill()
    await waitFor(() => expect(seen.doc?.status.county).toEqual({ kind: 'filled', source: { kind: 'details' } }))
    expect(seen.fields).toMatchObject({ name: 'Jane', county: 'Jane' })
    expect(seen.doc?.status.name).toEqual({ kind: 'filled', source: { kind: 'details' } })
  })

  it('a private number from the AI waits for her check, her real number swapped back in on this device', async () => {
    await fill()
    await waitFor(() => expect(seen.doc?.status.ssn).toEqual({ kind: 'review', value: '123-45-6789', source: { kind: 'details' } }))
    expect(seen.fields).not.toHaveProperty('ssn')
  })

  it('her details from the AI wait in a box the device reads as someone else\'s', async () => {
    vi.mocked(describe_.readAiFields).mockResolvedValue([...fields, { name: 'boss', type: 'text', page: 2, label: 'Employer name' }])
    vi.mocked(service.fillForm).mockResolvedValue(reply({ values: { boss: 'Jane', county: 'Jane' }, sources: { boss: 'details', county: 'details' } }))
    await fill()
    await waitFor(() => expect(seen.doc?.status.county?.kind).toBe('filled'))
    expect(seen.doc?.status.boss).toMatchObject({ kind: 'review', value: 'Jane' })
  })

  it('leaves answers not backed by her data waiting for her check, written nowhere', async () => {
    await fill()
    await waitFor(() => expect(seen.doc?.status.state).toMatchObject({ kind: 'review', value: 'ny', source: { kind: 'paper', title: 'Court letter', page: 2 } }))
    expect(seen.doc?.status.agree).toMatchObject({ kind: 'review', value: true })
    expect(seen.fields).not.toHaveProperty('state')
    expect(seen.fields).not.toHaveProperty('agree')
  })

  it('an answer the AI was unsure of waits for her check, even from her details', async () => {
    vi.mocked(service.fillForm).mockResolvedValue(reply({ values: { county: 'Jane' }, sources: { county: 'details' }, unsure: ['county'] }))
    await fill()
    await waitFor(() => expect(seen.doc?.status.county).toMatchObject({ kind: 'review', value: 'Jane' }))
  })

  it('never touches a box she typed herself', async () => {
    await fill([{ type: 'setField', name: 'name', value: 'Janet' }])
    await waitFor(() => expect(seen.doc?.status.county?.kind).toBe('filled'))
    expect(seen.fields.name).toBe('Janet')
    expect(seen.doc?.status.name).toEqual({ kind: 'typed' })
  })

  it('leaves an answer already saved in the PDF alone: not written, not suggested', async () => {
    saved.values = { name: 'Janet Saved', agree: false }
    vi.mocked(service.fillForm).mockResolvedValue(reply({ values: { name: 'Jane', agree: true, state: 'ny' }, sources: { state: 'k1' }, unsure: ['name'] }))
    await fill()
    await waitFor(() => expect(seen.doc?.status.agree).toMatchObject({ kind: 'review', value: true }))
    expect(seen.fields.name).toBeUndefined()
    expect(seen.doc?.status.name).toBeUndefined()
  })

  it('waits for the answers saved in the PDF before filling, so a quick Fill never writes over them', async () => {
    saved.values = null
    const user = userEvent.setup()
    const view = setup()
    await user.click(await screen.findByRole('button', { name: 'Fill' }))
    await new Promise(r => setTimeout(r, 50))
    expect(seen.fields).toEqual({})
    expect(service.fillForm).not.toHaveBeenCalled()
    saved.values = { name: 'Janet Saved' }
    view.refresh()
    await waitFor(() => expect(seen.doc?.status.county?.kind).toBe('filled'))
    expect(seen.fields.name).toBeUndefined()
  })

  it('a missing code opens the Fill panel at the code step; once saved, the fill goes on and the panel closes', async () => {
    vi.mocked(service.fillForm).mockRejectedValueOnce(new AiServiceError('code'))
    const check = vi.spyOn(service, 'checkCode').mockResolvedValue(true)
    const user = await fill()
    const panel = await screen.findByRole('complementary', { name: 'Fill' })
    expect(seen.panel).toEqual({ id: 'fill', step: 'code' })
    const box = within(panel).getByRole('textbox', { name: 'Access code' })
    expect(box).toHaveFocus()
    await user.type(box, 'abc')
    await user.click(within(panel).getByRole('button', { name: 'Save code' }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(seen.doc?.status.county?.kind).toBe('filled'))
    expect(seen.panel).toBeNull()
    check.mockRestore()
  })

  it('cancelling the code closes the panel and keeps what her details filled', async () => {
    vi.mocked(service.fillForm).mockRejectedValueOnce(new AiServiceError('code'))
    const user = await fill()
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('complementary', { name: 'Fill' })).not.toBeInTheDocument()
    expect(seen.fields.name).toBe('Jane')
    expect(service.fillForm).toHaveBeenCalledTimes(1)
  })

  it('says so when the PDF has no boxes, without asking the AI', async () => {
    vi.mocked(describe_.readAiFields).mockResolvedValue([{ name: 'total', type: 'text', page: 1, readOnly: true }])
    await fill()
    expect(await screen.findByText('This PDF has no boxes to fill. Tap the paper to add text.')).toBeInTheDocument()
    expect(service.fillForm).not.toHaveBeenCalled()
  })

  it('on a photo page not read yet, asks once whether the AI may read the picture, and asks nothing of the AI', async () => {
    vi.mocked(describe_.readAiFields).mockResolvedValue([{ name: 'blank:p0:1@1,1,1,1', type: 'text', page: 1, label: 'Blank 1 on page 1', photo: true }])
    await fill()
    await waitFor(() => expect(seen.panel).toEqual({ id: 'read' }))
    expect(service.fillForm).not.toHaveBeenCalled()
  })

  it('on a photo page she chose not to send, says Fill can\'t read it yet and offers Read the picture', async () => {
    localStorage.setItem('pdf-helper.read-pictures', 'no')
    vi.mocked(describe_.readAiFields).mockResolvedValue([{ name: 'blank:p0:1@1,1,1,1', type: 'text', page: 1, label: 'Blank 1 on page 1', photo: true }])
    const user = await fill()
    expect(await screen.findByText('Fill can’t read a picture yet. Tap each line to type.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Read the picture' }))
    expect(seen.panel).toEqual({ id: 'read' })
    expect(service.fillForm).not.toHaveBeenCalled()
    localStorage.clear()
  })

  it('reads the boxes with what the AI read on the photo pages this visit', async () => {
    const user = await fill()
    await waitFor(() => expect(service.fillForm).toHaveBeenCalled())
    const read = { lines: [], boxes: [] }
    act(() => seen.dispatch({ type: 'photoRead', file: seen.doc!.bytes, source: 0, read }))
    await user.click(screen.getByRole('button', { name: /^Fill/ }))
    await waitFor(() => expect(describe_.readAiFields).toHaveBeenLastCalledWith(expect.anything(), expect.anything(), { 0: read }))
  })

  it('keeps photo lines away from the AI when the PDF also has real boxes', async () => {
    vi.mocked(describe_.readAiFields).mockResolvedValue([...fields, { name: 'blank:p1:1@1,1,1,1', type: 'text', page: 2, label: 'Blank 1 on page 2', photo: true }])
    await fill()
    await waitFor(() => expect(service.fillForm).toHaveBeenCalled())
    const sent = vi.mocked(service.fillForm).mock.calls[0][0].fields.map((f: { name: string }) => f.name)
    expect(sent).not.toContain('blank:p1:1@1,1,1,1')
  })

  it('never shows a technical error from reading the PDF, and offers Try again', async () => {
    vi.mocked(describe_.readAiFields).mockRejectedValue(new Error('bad XRef entry'))
    await fill()
    expect(await screen.findByText(/couldn’t read the boxes on this PDF/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(message()).not.toMatch(/XRef/)
  })

  it('says to come back tomorrow when the daily limit is reached, with no Try again', async () => {
    vi.mocked(service.fillForm).mockRejectedValueOnce(new AiServiceError('cap'))
    await fill()
    expect(await screen.findByText('The AI has done all it can for today. Try again tomorrow.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('counts the daily limit once per AI round: one Fill is one call, her details cost nothing', async () => {
    await fill()
    await waitFor(() => expect(seen.doc?.status.county?.kind).toBe('filled'))
    expect(service.fillForm).toHaveBeenCalledTimes(1)
  })

  it('Try again in the message runs Fill again after the AI fails', async () => {
    vi.mocked(service.fillForm).mockRejectedValueOnce(new AiServiceError('upstream'))
    const user = await fill()
    const alert = await screen.findByRole('alert')
    await user.click(await within(alert).findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(seen.doc?.status.county?.kind).toBe('filled'))
    expect(service.fillForm).toHaveBeenCalledTimes(2)
  })

  it('the dock reads Filling… while it works, and closing the panel does not stop it', async () => {
    let answer: (r: ReturnType<typeof reply>) => void = () => {}
    vi.mocked(service.fillForm).mockReturnValue(new Promise(r => { answer = r }))
    await fill()
    expect(await screen.findByRole('button', { name: 'Filling…' })).toBeDisabled()
    answer(reply({ values: { county: 'Mercer' }, sources: { county: 'k1' } }))
    await screen.findByRole('button', { name: 'Fill' })
    expect(vi.mocked(service.fillForm).mock.calls[0][1]?.signal?.aborted).toBe(false)
  })

  it('with questions waiting, also says how many answers to check come first', async () => {
    const q = { id: 'q1', text: 'What county do you live in?', fields: ['county'], help: '', researchable: false }
    vi.mocked(service.fillForm).mockResolvedValue(reply({ values: { state: 'ny', agree: true }, sources: { state: 'k1' }, questions: [q] }))
    await fill()
    expect(await screen.findByText('1 question to answer, part by part. 2 answers to check first.')).toBeInTheDocument()
  })

  it('cancelling the code after her details filled never says All set', async () => {
    vi.mocked(service.fillForm).mockRejectedValueOnce(new AiServiceError('code'))
    const user = await fill()
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(await screen.findByText('Filled what’s saved on this device. The AI didn’t fill the rest.')).toBeInTheDocument()
  })

  it('says All set when it wrote answers, and Nothing new when the AI found nothing', async () => {
    vi.mocked(service.fillForm).mockResolvedValue(reply({ values: { county: 'Jane' }, sources: { county: 'details' } }))
    const user = await fill()
    expect(await screen.findByText('All set. Sign when you’re ready.')).toBeInTheDocument()
    vi.mocked(service.fillForm).mockResolvedValue(reply())
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    expect(await screen.findByText('Nothing new to fill. Tap the paper to add more.')).toBeInTheDocument()
  })
})
