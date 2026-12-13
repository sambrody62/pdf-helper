import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as service from '../../shared/aiService'
import * as describe_ from './describeFields'
import { fields, reply, seen, setup } from './aiFill.testUtils'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 2 }), destroy: () => {} }),
}))
vi.mock('../../shared/factDb', () => import('../../shared/factDb.memory.testutil'))
vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn(), research: vi.fn() }))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))

const county = { id: 'q1', text: 'What county do you live in?', fields: ['county'], help: '', researchable: false }

const fill = async () => {
  const user = userEvent.setup()
  setup()
  await user.click(await screen.findByRole('button', { name: 'Fill' }))
  return user
}

describe('the Fill panel', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply({ values: { name: 'Jane', state: 'ny' }, unsure: ['name'], sources: { name: 'details' } }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('opens with answers to check, each with its box, page, value and source', async () => {
    await fill()
    const list = await screen.findByRole('region', { name: 'Check these' })
    const rows = within(list).getAllByRole('listitem')
    expect(rows.map(r => r.textContent)).toEqual([
      expect.stringMatching(/Full name · page 1JaneFrom your details/),
      expect.stringMatching(/State · page 1New YorkOur best guess/),
    ])
    expect(screen.getByText('Check 2 answers we weren’t sure of. They’re marked on the paper.')).toBeInTheDocument()
  })

  it('Use this accepts a waiting box: it is written in with its source and leaves the list', async () => {
    const user = await fill()
    await user.click(await screen.findByRole('button', { name: 'Use this: Full name' }))
    expect(seen.fields.name).toBe('Jane')
    expect(seen.doc?.status.name).toEqual({ kind: 'filled', source: { kind: 'details' } })
    expect(screen.queryByRole('button', { name: 'Use this: Full name' })).not.toBeInTheDocument()
  })

  it('Change it closes the panel and puts the cursor in the box on the paper', async () => {
    const box = document.createElement('input')
    box.dataset.field = 'name'
    box.value = 'Jane'
    document.body.append(box)
    const user = await fill()
    await user.click(await screen.findByRole('button', { name: 'Change it: Full name' }))
    expect(screen.queryByRole('complementary', { name: 'Fill' })).not.toBeInTheDocument()
    await waitFor(() => expect(box).toHaveFocus())
    box.remove()
  })

  it('after Use this, the keyboard moves to the next answer\'s Use this, then to the panel heading', async () => {
    const user = await fill()
    await user.click(await screen.findByRole('button', { name: 'Use this: Full name' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Use this: State' })).toHaveFocus())
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Fill' })).toHaveFocus())
  })

  it('says there is nothing to check once every answer is settled', async () => {
    const user = await fill()
    await user.click(await screen.findByRole('button', { name: 'Use this: Full name' }))
    await user.click(screen.getByRole('button', { name: 'Use this: State' }))
    expect(screen.queryByRole('region', { name: 'Check these' })).not.toBeInTheDocument()
    expect(screen.getByText('Nothing to check right now. Press Fill to fill in this form.')).toBeInTheDocument()
  })

  it('Add instructions opens the Instructions and notes panel in its place', async () => {
    const user = await fill()
    await user.click(await screen.findByRole('button', { name: 'Add instructions' }))
    expect(seen.panel).toEqual({ id: 'notes' })
  })

  it('keeps her questions and answers when she closes the panel; Fill opens it again where she was', async () => {
    vi.mocked(service.fillForm).mockReset().mockResolvedValueOnce(reply({ values: { state: 'ny' }, questions: [county] }))
      .mockResolvedValueOnce(reply({ values: { county: 'Mercer' }, sources: { county: 'answer' } }))
    const user = await fill()
    await user.type(await screen.findByRole('textbox', { name: `Answer: ${county.text}` }), 'Mer')
    await user.click(screen.getByRole('button', { name: 'Close panel' }))
    expect(screen.queryByRole('complementary', { name: 'Fill' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    const answer = await screen.findByRole('textbox', { name: `Answer: ${county.text}` })
    expect(within(screen.getByRole('complementary', { name: 'Fill' })).getByText('New York')).toBeInTheDocument()
    expect(service.fillForm).toHaveBeenCalledTimes(1)
    await user.type(answer, 'cer')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(seen.fields.county).toBe('Mercer'))
    expect(vi.mocked(service.fillForm).mock.calls[1][0].answers).toEqual([{ question: county.text, answer: 'Mercer' }])
  })
})
