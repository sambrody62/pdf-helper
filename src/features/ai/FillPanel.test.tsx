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

const fill = async () => {
  const user = userEvent.setup()
  setup()
  await user.click(await screen.findByRole('button', { name: 'Fill' }))
  return user
}

describe('the Fill panel and checks on the paper', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply({ values: { name: 'Jane', state: 'ny' }, unsure: ['name'], sources: { name: 'details' } }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('answers to check show one at a time in the card, not in a panel', async () => {
    const user = await fill()
    const check = await screen.findByRole('region', { name: 'Full name' })
    expect(within(check).getByText('Jane')).toBeInTheDocument()
    expect(within(check).getByText('From your details')).toBeInTheDocument()
    expect(screen.queryByRole('complementary', { name: 'Fill' })).not.toBeInTheDocument()
    expect(screen.getByText('Check 2 answers we weren’t sure of. They’re marked on the paper.')).toBeInTheDocument()
    await user.click(within(check).getByRole('button', { name: 'Use this: Full name' }))
    const next = await screen.findByRole('region', { name: 'State' })
    expect(within(next).getByText('New York')).toBeInTheDocument()
    expect(within(next).getByText('Our best guess')).toBeInTheDocument()
  })

  it('Use this writes the answer in with its source; the last one says All set', async () => {
    const user = await fill()
    await user.click(await screen.findByRole('button', { name: 'Use this: Full name' }))
    expect(seen.fields.name).toBe('Jane')
    expect(seen.doc?.status.name).toEqual({ kind: 'filled', source: { kind: 'details' } })
    await user.click(await screen.findByRole('button', { name: 'Use this: State' }))
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
    expect(await screen.findByText('All set. Sign when you’re ready.')).toBeInTheDocument()
  })

  it('a check left for later is marked later and keeps its suggestion', async () => {
    const user = await fill()
    await user.click(within(await screen.findByRole('region', { name: 'Full name' })).getByRole('button', { name: "I'll find it later" }))
    expect(seen.doc?.laterFields).toEqual(['name'])
    expect(seen.doc?.status.name).toMatchObject({ kind: 'review', value: 'Jane' })
    expect(await screen.findByRole('region', { name: 'State' })).toBeInTheDocument()
  })

  it('Not for me drops the suggestion', async () => {
    const user = await fill()
    await user.click(within(await screen.findByRole('region', { name: 'Full name' })).getByRole('button', { name: 'Not for me' }))
    expect(seen.doc?.status.name).toBeUndefined()
    await screen.findByRole('region', { name: 'State' })
  })

  it('the Fill panel says where questions show when nothing is running', async () => {
    vi.mocked(service.fillForm).mockResolvedValue(reply())
    setup()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Fill' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Fill' })).toBeEnabled())
    expect(seen.panel).toBeNull()
  })
})
