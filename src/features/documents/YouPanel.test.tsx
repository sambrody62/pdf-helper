import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { fetchMock, message, openPanel, openWithPdf, resetAll } from './testHarness'
import { memoryTable } from '../../shared/factDb.memory.testutil'
import { makeFactBackup } from '../../shared/factBackup'
import { addDocument, addFacts, savePages, YOU_TOLD_US } from '../../shared/factStore'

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

describe('You panel: layout', () => {
  it('has Your details (with the details and private numbers slots), Your papers, Add a paper and Backups', async () => {
    await openPanel()
    expect(screen.getByRole('heading', { name: 'Your details' })).toBeInTheDocument()
    expect(screen.getByText('Details slot')).toBeInTheDocument()
    expect(screen.getByText('Private numbers slot')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your papers' })).toBeInTheDocument()
    expect(await screen.findByText(/no papers yet/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add a paper' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Backups' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back up my documents' })).toBeInTheDocument()
    expect(screen.getByLabelText('Load a backup')).toBeInTheDocument()
  })
})

describe('You panel: search', () => {
  it('appears only after a paper is added', async () => {
    const user = await openPanel()
    expect(screen.queryByRole('searchbox', { name: 'Search your papers' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add a paper' }))
    await user.upload(await screen.findByLabelText('Add a PDF or photo'), new File(['%PDF'], 'Lease.pdf', { type: 'application/pdf' }))
    expect(await screen.findByRole('searchbox', { name: 'Search your papers' })).toBeInTheDocument()
  })

  it('finds a phrase that is word for word in a paper, with the paper and page, the words marked', async () => {
    await savedPaper('Court judgment', ['Intro words.', 'Case No. 2024FA001187. Findings of fact.'])
    const user = await openPanel()
    await user.type(await screen.findByRole('searchbox', { name: 'Search your papers' }), 'Findings of fact')
    const results = await screen.findByRole('list', { name: 'Search results' })
    const items = within(results).getAllByRole('listitem')
    expect(items).toHaveLength(1)
    expect(items[0]).toHaveTextContent('Court judgment · page 2')
    expect([...items[0].querySelectorAll('mark')].map(m => m.textContent)).toEqual(['Findings', 'fact'])
    expect(screen.getByText('1 match')).toBeInTheDocument()
  })

  it('says "No matches in your papers." when nothing matches', async () => {
    await savedPaper('Lease', ['Rent is $900 per month.'])
    const user = await openPanel()
    await user.type(await screen.findByRole('searchbox', { name: 'Search your papers' }), 'zebra')
    expect(await screen.findByText('No matches in your papers.')).toBeInTheDocument()
  })
})

describe('You panel: facts', () => {
  it('each row shows where it came from: a paper and page, or you told us', async () => {
    const d = await addDocument({ title: 'Court judgment', kind: 'pdf', blob: pdf() })
    await addFacts([
      { docId: d.id, text: 'County: Dane', page: 5, source: 'Court judgment', edited: false },
      { docId: null, text: 'My case number is 2025FA001234', source: YOU_TOLD_US, edited: false },
    ])
    await openPanel()
    const fromPaper = (await screen.findByText('County: Dane')).closest('li')!
    expect(fromPaper).toHaveTextContent('From Court judgment, page 5')
    expect(screen.getByText('My case number is 2025FA001234').closest('li')).toHaveTextContent('You told us')
  })

  it('adds a fact by hand, editing a row saves it, and removing a fact removes it', async () => {
    const user = await openPanel()
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
    await user.type(screen.getByRole('textbox', { name: 'Add a fact' }), 'My case number is 2025FA001234')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(await screen.findByText('My case number is 2025FA001234')).toBeInTheDocument()
    expect(memoryTable('facts')).toMatchObject([{ docId: null, source: 'You told us', edited: false }])

    await user.click(screen.getByRole('button', { name: 'Change My case number is 2025FA001234' }))
    const box = screen.getByRole('textbox', { name: 'Fact' })
    await user.clear(box)
    await user.type(box, 'Case 2025FA009999')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Case 2025FA009999')).toBeInTheDocument()
    expect(memoryTable('facts')).toMatchObject([{ text: 'Case 2025FA009999' }])

    await user.click(screen.getByRole('button', { name: 'Remove Case 2025FA009999' }))
    await waitFor(() => expect(memoryTable('facts')).toHaveLength(0))
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('You panel: papers', () => {
  it('Add a paper opens the add-paper step, which says what happens to papers; adding goes back to the list', async () => {
    const user = await openWithPdf('Lease.pdf')
    expect(memoryTable('documents')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Read this document' })).toBeInTheDocument()
    expect(message()).toContain('Added "Lease". Now tap "Read this document".')
    await user.click(screen.getByRole('button', { name: 'Add a paper' }))
    expect(screen.getByText(/reading a paper sends its words or pictures to the AI one time/i)).toBeInTheDocument()
    expect(screen.getByText(/photos are sent just as they look/i)).toBeInTheDocument()
    const camera = screen.getByLabelText('Take a picture')
    expect(camera).toHaveAttribute('accept', 'image/*')
    expect(camera).toHaveAttribute('capture', 'environment')
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('heading', { name: 'Your papers' })).toBeInTheDocument()
  })

  it('step "addPaper" opens the add-paper step straight away', async () => {
    await openPanel('addPaper')
    expect(screen.getByLabelText('Add a PDF or photo')).toHaveFocus()
    expect(screen.queryByRole('heading', { name: 'Your details' })).not.toBeInTheDocument()
  })

  it('says what to pick when the file is not a PDF or a picture', async () => {
    await openPanel('addPaper')
    const input = screen.getByLabelText('Add a PDF or photo')
    fireEvent.change(input, { target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] } })
    await waitFor(() => expect(message()).toContain("That file isn't a PDF or a picture. Pick a PDF or a photo."))
    expect(memoryTable('documents')).toHaveLength(0)
  })

  it('asks "Are you sure?" before deleting a paper and its facts', async () => {
    const user = await openWithPdf('Lease.pdf')
    await user.click(screen.getByRole('button', { name: 'Delete Lease' }))
    const ask = screen.getByRole('group', { name: 'Delete Lease and its facts?' })
    await user.click(within(ask).getByRole('button', { name: 'No, keep it' }))
    expect(screen.getByRole('heading', { name: 'Lease' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete Lease' }))
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Lease' })).not.toBeInTheDocument())
    expect(memoryTable('documents')).toHaveLength(0)
  })

  it('asks her to read an older paper again so it can be searched', async () => {
    const d = await addDocument({ title: 'Old order', kind: 'pdf', blob: pdf() })
    await addFacts([{ docId: d.id, text: 'Judge: Lee', source: 'Old order', edited: false }])
    await savedPaper('New order', ['Judge Lee'])
    await openPanel()
    const old = await screen.findByRole('region', { name: 'Old order' })
    expect(old).toHaveTextContent('Tap "Read it again" so you can search this paper.')
    expect(screen.getByRole('region', { name: 'New order' })).not.toHaveTextContent(/so you can search/)
  })
})

describe('You panel: backups', () => {
  it('loads a backup file and says how much came back', async () => {
    const doc = { id: 'd1', title: 'Lease', addedAt: '2026-01-01T00:00:00.000Z', kind: 'pdf' as const, blob: new Blob(['%PDF']) }
    const fact = { id: 'f1', docId: 'd1', text: 'Rent: $900', source: 'Lease', edited: false }
    const text = await makeFactBackup([doc], [fact])
    const user = await openPanel()
    await user.upload(screen.getByLabelText('Load a backup'), new File([text], 'my-documents.json', { type: 'application/json' }))
    await waitFor(() => expect(message()).toContain('Loaded 1 paper and 1 fact.'))
    expect(await screen.findByText('Rent: $900')).toBeInTheDocument()
  })

  it('says what to pick when the file is not a backup', async () => {
    const user = await openPanel()
    await user.upload(screen.getByLabelText('Load a backup'), new File(['{}'], 'x.json', { type: 'application/json' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Back up my documents/)
  })
})
