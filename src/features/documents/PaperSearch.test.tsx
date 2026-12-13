import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { openPanel, resetAll } from './testHarness'
import { addDocument, addFacts, savePages } from '../../shared/factStore'

vi.mock('../../shared/factDb', () => import('../../shared/factDb.memory.testutil'))
vi.mock('../../shared/paperInput', () => ({ readDocumentInput: vi.fn() }))

beforeEach(resetAll)
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

const pdf = () => new Blob(['%PDF'], { type: 'application/pdf' })

async function savedPaper(title: string, pages: string[]) {
  const d = await addDocument({ title, kind: 'pdf', blob: pdf() })
  await savePages(d.id, pages.map((text, i) => ({ page: i + 1, text })))
  return d
}

describe('Search your papers', () => {
  it('shows matching passages with the paper title and page, the words marked', async () => {
    await savedPaper('Custody order', ['Intro words.', 'Child support is $400 per month.'])
    await savedPaper('Lease', ['Rent is $900 per month.'])
    const user = await openPanel()
    await user.type(await screen.findByRole('searchbox', { name: 'Search your papers' }), 'child support')
    const results = await screen.findByRole('list', { name: 'Search results' })
    const items = within(results).getAllByRole('listitem')
    expect(items).toHaveLength(1)
    expect(items[0]).toHaveTextContent('Custody order · page 2')
    expect(items[0]).toHaveTextContent('Child support is $400 per month.')
    expect([...items[0].querySelectorAll('mark')].map(m => m.textContent)).toEqual(['Child', 'support'])
    expect(screen.getByText('1 match').closest('[aria-live]')).toHaveAttribute('aria-live', 'polite')
  })

  it('says so when nothing matches', async () => {
    await savedPaper('Lease', ['Rent is $900 per month.'])
    const user = await openPanel()
    await user.type(await screen.findByRole('searchbox', { name: 'Search your papers' }), 'zebra')
    expect(await screen.findByText('No matches in your papers.')).toBeInTheDocument()
  })

  it('says to read a paper first when none can be searched yet', async () => {
    await addDocument({ title: 'Unread', kind: 'pdf', blob: pdf() })
    const user = await openPanel()
    await user.type(await screen.findByRole('searchbox', { name: 'Search your papers' }), 'rent')
    expect(await screen.findByText('Read a paper first. Then you can search it.')).toBeInTheDocument()
  })

  it('asks her to read an older paper again so it can be searched', async () => {
    const d = await addDocument({ title: 'Old order', kind: 'pdf', blob: pdf() })
    await addFacts([{ docId: d.id, text: 'Judge: Lee', source: 'Old order', edited: false }])
    await savedPaper('New order', ['Judge Lee'])
    await openPanel()
    const old = await screen.findByRole('region', { name: 'Old order' })
    expect(old).toHaveTextContent('Tap "Read it again" so you can search this paper.')
    const fresh = screen.getByRole('region', { name: 'New order' })
    expect(fresh).not.toHaveTextContent(/so you can search/)
  })
})
