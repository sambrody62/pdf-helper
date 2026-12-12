import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { fetchMock, openPanel, openWithPdf, resetAll } from './testHarness'
import { memoryTable } from '../../shared/factDb.memory.testutil'
import { makeFactBackup } from '../../shared/factBackup'

vi.mock('../../shared/factDb', () => import('../../shared/factDb.memory.testutil'))
vi.mock('../../shared/paperInput', () => ({ readDocumentInput: vi.fn() }))

beforeEach(resetAll)
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

describe('My documents window', () => {
  it('explains in plain words what happens to her papers', async () => {
    await openPanel()
    const dialog = screen.getByRole('dialog', { name: 'My documents' })
    expect(dialog).toHaveTextContent(
      'The AI reads your papers once and makes a list of facts. Check the list. '
      + 'When you fill a form, the AI gets the list and a few short parts of your papers that fit the form.')
    expect(dialog).not.toHaveTextContent(/only the list is used/i)
    expect(dialog).toHaveTextContent(/reading a paper sends its words or pictures to the AI one time/i)
    expect(dialog).toHaveTextContent(/photos are sent just as they look/i)
    expect(dialog).not.toHaveTextContent(/Social Security numbers are hidden\./)
    expect(dialog).toHaveTextContent(/no papers yet/i)
  })

  it('adds a PDF and shows it by name', async () => {
    await openWithPdf('Lease.pdf')
    expect(memoryTable('documents')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Read this document' })).toBeInTheDocument()
  })

  it('has a camera button for taking a picture of a paper', async () => {
    await openPanel()
    const camera = screen.getByLabelText('Take a picture')
    expect(camera).toHaveAttribute('accept', 'image/*')
    expect(camera).toHaveAttribute('capture', 'environment')
  })

  it('says what to pick when the file is not a PDF or a picture', async () => {
    await openPanel()
    const input = screen.getByLabelText('Add a PDF or photo')
    fireEvent.change(input, { target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] } })
    expect(await screen.findByRole('alert')).toHaveTextContent("That file isn't a PDF or a picture. Pick a PDF or a photo.")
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
})

describe('facts she types in', () => {
  it('adds, changes and deletes a fact by hand', async () => {
    const user = await openPanel()
    await user.type(screen.getByRole('textbox', { name: 'Add a fact' }), 'My case number is 2025FA001234')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(await screen.findByText('My case number is 2025FA001234')).toBeInTheDocument()
    expect(memoryTable('facts')).toMatchObject([{ docId: null, source: 'You told us', edited: false }])

    await user.click(screen.getByRole('button', { name: 'Change: My case number is 2025FA001234' }))
    const box = screen.getByRole('textbox', { name: 'Fact' })
    await user.clear(box)
    await user.type(box, 'Case 2025FA009999')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Case 2025FA009999')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete: Case 2025FA009999' }))
    await waitFor(() => expect(memoryTable('facts')).toHaveLength(0))
  })

  it('does not add an empty fact', async () => {
    await openPanel()
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('backup', () => {
  it('loads a backup file and says how much came back', async () => {
    const doc = { id: 'd1', title: 'Lease', addedAt: '2026-01-01T00:00:00.000Z', kind: 'pdf' as const, blob: new Blob(['%PDF']) }
    const fact = { id: 'f1', docId: 'd1', text: 'Rent: $900', source: 'Lease', edited: false }
    const text = await makeFactBackup([doc], [fact])
    const user = await openPanel()
    await user.upload(screen.getByLabelText('Load a backup'), new File([text], 'my-documents.json', { type: 'application/json' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Loaded 1 paper and 1 fact.')
    expect(await screen.findByText('Rent: $900')).toBeInTheDocument()
  })

  it('says what to pick when the file is not a backup', async () => {
    const user = await openPanel()
    await user.upload(screen.getByLabelText('Load a backup'), new File(['{}'], 'x.json', { type: 'application/json' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Back up my documents/)
  })
})
