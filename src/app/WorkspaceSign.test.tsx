import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
vi.mock('../shared/factDb', () => import('../shared/factDb.memory.testutil'))
vi.mock('../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn() }))
vi.mock('../features/ai/describeFields', () => ({ readAiFields: vi.fn() }))
vi.mock('../features/signatures/signatureDb', () => import('../features/signatures/memoryDb.testutil'))

import * as service from '../shared/aiService'
import { resetFactDb } from '../shared/factDb.memory.testutil'
import * as describe_ from '../features/ai/describeFields'
import { resetMemoryDb } from '../features/signatures/memoryDb.testutil'
import { fakeFormPdf, live, openFromStart, textWidget } from './testHarness'

beforeEach(() => {
  localStorage.clear()
  resetFactDb()
  resetMemoryDb([{ id: 's1', name: 'Jane', dataUrl: 'data:image/png;base64,AAA', aspect: 3, created: '2026-01-01T00:00:00.000Z' }])
  Element.prototype.scrollIntoView = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  const sig = { ...textWidget('sig', [300, 100, 560, 116]), alternativeText: 'Signature of applicant' }
  const date = { ...textWidget('date', [40, 100, 200, 116]), alternativeText: 'Date' }
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1, [sig, date])), destroy: vi.fn() }))
  vi.mocked(describe_.readAiFields).mockResolvedValue([
    { name: 'date', type: 'text', page: 1, label: 'Date' }, { name: 'sig', type: 'text', page: 1, label: 'Signature of applicant' },
  ])
  vi.mocked(service.fillForm).mockReset().mockResolvedValue({ values: {}, sources: {}, unsure: [], questions: [] })
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener: () => {}, removeEventListener: () => {} }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('signing from the sign question', () => {
  it('"Signature added. Drag it to move it." stays up; the questions ending does not replace it', async () => {
    localStorage.setItem('pdf-helper.ai-code', 'code')
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    const date = await screen.findByRole('region', { name: 'What date goes here?' })
    await user.click(within(date).getByRole('button', { name: /Use today/ }))
    const ask = await screen.findByRole('region', { name: 'Sign the form' })
    await user.click(within(ask).getByRole('button', { name: 'Sign' }))
    await user.click(await screen.findByRole('button', { name: 'Jane' }))
    await waitFor(() => expect(live.state!.doc!.overlays).toHaveLength(1))
    expect(await screen.findByText('Signature added. Drag it to move it.')).toBeInTheDocument()
    await new Promise(r => setTimeout(r, 50))
    expect(screen.getByText('Signature added. Drag it to move it.')).toBeInTheDocument()
    expect(screen.queryByText(/All set/)).not.toBeInTheDocument()
  })
})
