import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'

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
import { resetFactDb } from '../shared/factDb.memory.testutil'
import * as describe_ from '../features/ai/describeFields'
import { fakeFormPdf, live, openFromStart, pickFromMenu, textWidget } from './testHarness'

const county = { id: 'q1', text: 'What county do you live in?', fields: ['county'], help: 'Where your home is.', researchable: false }
const reply = (p: Partial<service.FillResponse> = {}) => ({ values: {}, sources: {}, unsure: [], questions: [], ...p })

beforeEach(() => {
  localStorage.clear()
  resetFactDb()
  Element.prototype.scrollIntoView = vi.fn()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1, [textWidget('county', [100, 600, 300, 620])])), destroy: vi.fn() }))
  vi.mocked(describe_.readAiFields).mockResolvedValue([{ name: 'county', type: 'text', page: 1, label: 'County' }])
  vi.mocked(service.fillForm).mockReset().mockResolvedValueOnce(reply({ questions: [county] })).mockResolvedValue(reply())
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener: () => {}, removeEventListener: () => {} }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers() })

async function ask() {
  const user = await openFromStart()
  const box = await screen.findByRole('textbox', { name: 'county' })
  await user.click(screen.getByRole('button', { name: 'Fill' }))
  const card = await screen.findByRole('region', { name: county.text })
  return { user, box, card }
}

describe('the question beside its box', () => {
  it('shows in #active-question, the box points to it, and the paper makes room on wide screens', async () => {
    const { box, card } = await ask()
    expect(card.closest('#active-question')).toHaveClass('ph-ask')
    expect(box).toHaveAttribute('aria-describedby', 'active-question')
    expect(box).toHaveAttribute('data-state', 'review')
    expect(document.querySelector('.ph-workspace')).toHaveAttribute('data-asking')
  })

  it('moves focus into the card once it is placed', async () => {
    const { card } = await ask()
    await waitFor(() => expect(within(card).getByRole('textbox', { name: `Answer: ${county.text}` })).toHaveFocus())
  })

  it('leaves the cursor in the box when she is typing on the paper', async () => {
    const { user, box } = await ask()
    await user.click(box)
    await new Promise(r => setTimeout(r, 100))
    expect(box).toHaveFocus()
  })

  it('Escape closes the question, and focus returns to its box', async () => {
    const { user, box } = await ask()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: county.text })).not.toBeInTheDocument()
    expect(box).toHaveFocus()
    expect(box).not.toHaveAttribute('aria-describedby')
    expect(document.querySelector('.ph-workspace')).not.toHaveAttribute('data-asking')
  })

  it('with the chooser open while a question shows, Escape closes the chooser first', async () => {
    const { user } = await ask()
    const sheet = screen.getByRole('img', { name: 'Picture of page 1' }).parentElement!
    vi.spyOn(sheet, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 612, height: 792, right: 612, bottom: 792, x: 0, y: 0, toJSON: () => ({}) })
    fireEvent.click(sheet, { clientX: 300, clientY: 700 })
    expect(screen.getByRole('group', { name: 'Add to the paper' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('group', { name: 'Add to the paper' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: county.text })).toBeInTheDocument()
  })

  it('a panel hides the card; closing it brings the card back', async () => {
    const { user } = await ask()
    await pickFromMenu(user, 'Help')
    expect(screen.queryByRole('region', { name: county.text })).not.toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(await screen.findByRole('region', { name: county.text })).toBeInTheDocument()
  })

  it('Fill in the dock brings a closed question back without asking the AI again', async () => {
    const { user } = await ask()
    await user.click(screen.getByRole('button', { name: 'Close question' }))
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    expect(await screen.findByRole('region', { name: county.text })).toBeInTheDocument()
    expect(service.fillForm).toHaveBeenCalledTimes(1)
  })

  it('her answer goes to the AI and the card goes away', async () => {
    vi.mocked(service.fillForm).mockReset().mockResolvedValueOnce(reply({ questions: [county] }))
      .mockResolvedValueOnce(reply({ values: { county: 'Mercer' }, sources: { county: 'answer' } }))
    const { user, card } = await ask()
    await user.type(within(card).getByRole('textbox', { name: `Answer: ${county.text}` }), 'Mercer{Enter}')
    await waitFor(() => expect(live.state!.doc!.fields.county).toBe('Mercer'))
    expect(screen.queryByRole('region', { name: county.text })).not.toBeInTheDocument()
    act(() => {})
  })

  it('after Use this, the keyboard moves to the next check\'s Use this; after the last, back to its box', async () => {
    loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1, [textWidget('county', [100, 600, 300, 620]), textWidget('city', [100, 560, 300, 580])])), destroy: vi.fn() }))
    vi.mocked(describe_.readAiFields).mockResolvedValue([{ name: 'county', type: 'text', page: 1, label: 'County' }, { name: 'city', type: 'text', page: 1, label: 'City' }])
    vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply({ values: { county: 'Mercer', city: 'Trenton' }, unsure: ['county', 'city'] }))
    const user = await openFromStart()
    await screen.findByRole('textbox', { name: 'city' })
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    const first = await screen.findByRole('region', { name: 'county' })
    await waitFor(() => expect(within(first).getByRole('button', { name: /Use this/ })).toHaveFocus())
    await user.keyboard('{Enter}')
    const second = await screen.findByRole('region', { name: 'city' })
    await waitFor(() => expect(within(second).getByRole('button', { name: /Use this/ })).toHaveFocus())
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'city' })).toHaveFocus())
  })

  it('leaves the cursor where she is typing, even in another box on the paper', async () => {
    loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1, [textWidget('county', [100, 600, 300, 620]), textWidget('city', [100, 560, 300, 580])])), destroy: vi.fn() }))
    let reply1: (r: service.FillResponse) => void = () => {}
    vi.mocked(service.fillForm).mockReset().mockReturnValueOnce(new Promise(r => { reply1 = r })).mockResolvedValue(reply())
    const user = await openFromStart()
    const city = await screen.findByRole('textbox', { name: 'city' })
    await user.click(screen.getByRole('button', { name: 'Fill' }))
    await user.click(city)
    act(() => reply1(reply({ questions: [county] })))
    await screen.findByRole('region', { name: county.text })
    await new Promise(r => setTimeout(r, 100))
    expect(screen.getByRole('textbox', { name: 'city' })).toHaveFocus()
  })
})
