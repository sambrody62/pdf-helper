import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as service from '../../shared/aiService'
import * as describe_ from './describeFields'
import type { AiField } from './describeFields'
import { reply, seen, setup } from './aiFill.testUtils'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 1 }), destroy: () => {} }),
}))
vi.mock('../../shared/factDb', () => import('../../shared/factDb.memory.testutil'))
vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn() }))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))
const saved = vi.hoisted(() => ({ values: {} as Record<string, string | boolean> }))
vi.mock('../../shared/useFormFields', async orig => ({ ...(await orig()), useFormValues: () => saved.values }))

const KEY = 'pdf-helper.my-details'
const fields: AiField[] = [
  { name: 'nm', type: 'text', page: 1, label: 'Full name' },
  { name: 'ph', type: 'text', page: 2, label: 'Phone' },
  { name: 'boss', type: 'text', page: 2, label: 'Name', section: 'Employers Only' },
]

const fill = async (first: Parameters<typeof setup>[0] = []) => {
  const user = userEvent.setup()
  setup(first)
  await user.click(await screen.findByRole('button', { name: 'Fill' }))
  return user
}

describe('Fill: her saved details first, on this device', () => {
  beforeEach(() => {
    localStorage.clear()
    saved.values = {}
    localStorage.setItem(KEY, JSON.stringify({ firstName: 'Jane', lastName: 'Doe', phone: '609-555-0142' }))
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply())
  })
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

  it('writes her details in before asking the AI, each with its source, and only in her own boxes', async () => {
    let atAsk: Record<string, unknown> = {}
    // One task later, so the document has rendered what was written before the AI was asked.
    vi.mocked(service.fillForm).mockImplementation(async () => { await new Promise(r => setTimeout(r)); atAsk = { ...seen.fields }; return reply() })
    await fill()
    await waitFor(() => expect(service.fillForm).toHaveBeenCalled())
    expect(atAsk).toEqual({ nm: 'Jane Doe', ph: '(609) 555-0142' })
    expect(seen.doc?.status.ph).toEqual({ kind: 'filled', source: { kind: 'details' } })
    expect(seen.fields).not.toHaveProperty('boss')
  })

  it('brings the first box about to be written into view when Fill starts, at once with reduced motion', async () => {
    const box = document.createElement('input')
    box.dataset.field = 'nm'
    document.body.append(box)
    const scroll = vi.fn()
    box.scrollIntoView = scroll
    await fill()
    await waitFor(() => expect(seen.fields.nm).toBe('Jane Doe'))
    expect(scroll).toHaveBeenCalledWith({ block: 'center', behavior: 'auto' })
    box.remove()
  })

  it('offline, fills from her details only and says so', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    await fill()
    expect(await screen.findByText('You’re offline. Filled what’s saved on this device.')).toBeInTheDocument()
    expect(seen.fields).toEqual({ nm: 'Jane Doe', ph: '(609) 555-0142' })
    expect(service.fillForm).not.toHaveBeenCalled()
  })

  it('never writes over a box she typed, or one with an answer saved in the PDF', async () => {
    saved.values = { nm: 'Janet Saved' }
    await fill([{ type: 'setField', name: 'ph', value: '555-0000' }])
    await screen.findByText(/Nothing new to fill/)
    expect(seen.fields).toEqual({ ph: '555-0000' })
    expect(seen.doc?.status.nm).toBeUndefined()
  })

  it('a guess from her details (a bare Address) waits for her check', async () => {
    localStorage.setItem(KEY, JSON.stringify({ firstName: 'Jane', street: '1 Main St', city: 'Trenton', state: 'NJ', zip: '08608' }))
    vi.mocked(describe_.readAiFields).mockResolvedValue([{ name: 'addr', type: 'text', page: 1, label: 'Address' }])
    await fill()
    await waitFor(() => expect(seen.doc?.status.addr).toMatchObject({ kind: 'review', source: { kind: 'details' } }))
    expect(seen.fields).not.toHaveProperty('addr')
  })

  it('leaves a date to sign by empty, for the date question to ask (no "today" from her details)', async () => {
    vi.mocked(describe_.readAiFields).mockResolvedValue([...fields, { name: 'd', type: 'text', page: 1, label: 'Date' }])
    await fill()
    await waitFor(() => expect(seen.fields.nm).toBe('Jane Doe'))
    expect(seen.fields).not.toHaveProperty('d')
    expect(seen.doc?.status.d).toBeUndefined()
  })

  it('marks a private number from her details as private (shown as "From You" with a lock)', async () => {
    localStorage.setItem(KEY, JSON.stringify({ firstName: 'Jane', lastName: 'Doe', ssn: '123-45-6789' }))
    vi.mocked(describe_.readAiFields).mockResolvedValue([...fields, { name: 'ssn', type: 'text', page: 1, label: 'Social Security number' }])
    await fill()
    await waitFor(() => expect(seen.doc?.status.ssn).toEqual({ kind: 'filled', source: { kind: 'details', private: true } }))
    expect(seen.doc?.status.nm).toEqual({ kind: 'filled', source: { kind: 'details' } })
  })

  it('warns when it left boxes empty because they could be someone else\'s, and the warning stays', async () => {
    vi.mocked(describe_.readAiFields).mockResolvedValue([...fields, { name: 'p', type: 'text', page: 1, label: 'PETITIONER' }, { name: 'sig', type: 'text', page: 1, label: 'Print name' }])
    await fill()
    const warning = await screen.findByText(/could be for you or for someone else/)
    expect(warning.closest('[data-tone]')).toHaveAttribute('data-tone', 'warning')
  })

  it('with no saved details, goes straight to the AI', async () => {
    localStorage.removeItem(KEY)
    vi.mocked(service.fillForm).mockResolvedValue(reply({ values: { nm: 'Ann' }, sources: { nm: 'details' }, unsure: ['nm'] }))
    await fill()
    await waitFor(() => expect(seen.doc?.status.nm).toMatchObject({ kind: 'review', value: 'Ann' }))
  })
})
