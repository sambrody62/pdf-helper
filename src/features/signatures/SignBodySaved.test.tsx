import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderSignBody } from './signBody.testutil'
import { memoryRows, resetMemoryDb } from './memoryDb.testutil'
import { makeBackup } from './backup'
import { saveFile } from '../../shared/saveFile'
import type { SavedSignature } from './types'

afterEach(cleanup)

vi.mock('../../shared/pdfjs', () => ({ loadPdf: () => ({ promise: new Promise(() => {}), destroy: () => {} }) }))
vi.mock('./signatureDb', () => import('./memoryDb.testutil'))
vi.mock('./canvasGlue', () => ({ drawPadToSignature: vi.fn(), videoToSignature: vi.fn() }))
vi.mock('../../shared/saveFile', () => ({ saveFile: vi.fn(async () => true) }))

const PNG = 'data:image/png;base64,AAA'
const a: SavedSignature = { id: 'a', name: 'Full name', dataUrl: PNG, aspect: 3, created: '2026-01-01T00:00:00.000Z' }
const b: SavedSignature = { id: 'b', name: 'Initials', dataUrl: PNG + 'B', aspect: 1.5, created: '2026-01-02T00:00:00.000Z' }

function setup() {
  const user = userEvent.setup()
  renderSignBody()
  return user
}

beforeEach(() => { resetMemoryDb([a, b]); vi.mocked(saveFile).mockClear() })

describe('saved signatures', () => {
  it('renames a signature', async () => {
    const user = setup()
    await user.click(await screen.findByRole('button', { name: 'Rename Initials' }))
    const box = screen.getByRole('textbox', { name: 'New name' })
    await user.clear(box)
    await user.type(box, 'Short{Enter}')
    expect(await screen.findByRole('button', { name: 'Short' })).toBeInTheDocument()
    expect(memoryRows().find(r => r.id === 'b')!.name).toBe('Short')
  })

  it('asks before deleting, and "No" keeps it', async () => {
    const user = setup()
    await user.click(await screen.findByRole('button', { name: 'Delete Initials' }))
    expect(screen.getByText(/delete this signature\?/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'No, keep it' }))
    expect(screen.getByRole('button', { name: 'Initials' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete Initials' }))
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(screen.queryByRole('button', { name: 'Initials' })).not.toBeInTheDocument()
    expect(memoryRows().map(r => r.id)).toEqual(['a'])
  })
})

describe('backups', () => {
  it('saves a backup file', async () => {
    const user = setup()
    await user.click(await screen.findByRole('button', { name: 'Back up my signatures' }))
    expect(saveFile).toHaveBeenCalledWith('my-signatures.json', expect.any(Function))
    const blob = await vi.mocked(saveFile).mock.calls[0][1]()
    expect(await blob.text()).toBe(makeBackup([a, b]))
  })

  it('cannot back up when there is nothing saved', async () => {
    resetMemoryDb([])
    setup()
    await screen.findByText(/no saved signatures yet/i)
    expect(screen.getByRole('button', { name: 'Back up my signatures' })).toBeDisabled()
  })

  it('loads a backup and skips ones already here', async () => {
    resetMemoryDb([a])
    const user = setup()
    await screen.findByRole('button', { name: 'Full name' })
    const file = new File([makeBackup([a, b])], 'my-signatures.json', { type: 'application/json' })
    await user.upload(screen.getByLabelText('Load a backup'), file)
    expect(await screen.findByRole('button', { name: 'Initials' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Loaded 1 signature.')
    expect(memoryRows()).toHaveLength(2)
  })

  it('explains when the file is not a backup', async () => {
    const user = setup()
    await screen.findByRole('button', { name: 'Full name' })
    await user.upload(screen.getByLabelText('Load a backup'), new File(['nope'], 'x.json', { type: 'application/json' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/isn't a signature backup/)
  })
})
