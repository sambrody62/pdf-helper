import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
vi.mock('../shared/factDb', () => import('../shared/factDb.memory.testutil'))
vi.mock('../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn() }))
vi.mock('../features/ai/describeFields', () => ({ readAiFields: vi.fn() }))

import * as service from '../shared/aiService'
import { AiServiceError } from '../shared/aiService'
import { resetFactDb } from '../shared/factDb.memory.testutil'
import * as describe_ from '../features/ai/describeFields'
import type { AiField } from '../features/ai/describeFields'
import { fakeFormPdf, live, openFromStart } from './testHarness'

const fields: AiField[] = [
  { name: 'nm', type: 'text', page: 1, label: 'Full name' },
  { name: 'county', type: 'text', page: 1, label: 'County' },
]
const reply = (p: Partial<service.FillResponse> = {}) => ({ values: {}, sources: {}, unsure: [], questions: [], ...p })

beforeEach(() => {
  localStorage.clear()
  resetFactDb()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1)), destroy: vi.fn() }))
  vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
  vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply())
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener: () => {}, removeEventListener: () => {} }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers() })

describe('Fill in the dock', () => {
  it('without an access code opens the Fill panel at the code step; Escape closes only the panel, the picked signature stays', async () => {
    vi.mocked(service.fillForm).mockRejectedValue(new AiServiceError('code'))
    const user = await openFromStart()
    act(() => live.dispatch!({ type: 'setTool', tool: { kind: 'signature', dataUrl: 'data:,', aspect: 3 } }))
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    const panel = await screen.findByRole('complementary', { name: 'Fill' })
    expect(within(panel).getByRole('textbox', { name: 'Access code' })).toHaveFocus()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Fill' })).not.toBeInTheDocument())
    expect(live.state!.tool.kind).toBe('signature')
    expect(screen.getByRole('button', { name: 'Fill' })).toHaveFocus()
  })

  it('a retryable AI error shows Try again, and pressing it runs Fill again', async () => {
    vi.mocked(service.fillForm).mockRejectedValueOnce(new AiServiceError('busy'))
      .mockResolvedValueOnce(reply({ values: { county: 'Mercer' }, unsure: ['county'] }))
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The AI is busy. Wait a minute and try again.')
    await user.click(within(alert).getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(live.state!.doc!.status.county).toMatchObject({ kind: 'review', value: 'Mercer' }))
    expect(service.fillForm).toHaveBeenCalledTimes(2)
  })

  it('the two-people warning stays after 6 s until dismissed', async () => {
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ firstName: 'Jane', lastName: 'Doe' }))
    vi.mocked(describe_.readAiFields).mockResolvedValue([...fields, { name: 'p', type: 'text', page: 1, label: 'PETITIONER' }, { name: 'sig', type: 'text', page: 1, label: 'Print name' }])
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    const warning = await screen.findByText('Some boxes could be for you or for someone else, so we left them empty.')
    vi.useFakeTimers()
    act(() => { vi.advanceTimersByTime(7000) })
    expect(warning).toBeInTheDocument()
    vi.useRealTimers()
    await user.click(screen.getByRole('button', { name: 'Close message' }))
    expect(screen.queryByText(/could be for you or for someone else/)).not.toBeInTheDocument()
  })

  it('reads Filling… while it works, then writes her details into the boxes', async () => {
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ firstName: 'Jane', lastName: 'Doe' }))
    let answer: (r: ReturnType<typeof reply>) => void = () => {}
    vi.mocked(service.fillForm).mockReturnValue(new Promise(r => { answer = r }))
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    expect(await screen.findByRole('button', { name: 'Filling…' })).toBeDisabled()
    await waitFor(() => expect(live.state!.doc!.fields.nm).toBe('Jane Doe'))
    answer(reply())
    expect(await screen.findByText('All set. Sign when you’re ready.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fill' })).toBeEnabled()
  })
})
