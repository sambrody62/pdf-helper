import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NotesPanel } from './NotesPanel'
import { memoryTable, resetFactDb } from './factDb.memory.testutil'
import { readDocumentInput } from './paperInput'
import { setAccessCode } from './aiService'
import { instructionsFor } from './formNotes'
import { EMPTY_DETAILS, saveDetails } from './myDetails'
import { NoticeProvider, useNotice } from './notice/NoticeContext'
import { LiveMessage } from './pdf-ui'

vi.mock('./factDb', () => import('./factDb.memory.testutil'))
vi.mock('./paperInput', () => ({ readDocumentInput: vi.fn() }))

const readInput = vi.mocked(readDocumentInput)
const fetchMock = vi.fn()
const form = new Uint8Array([1, 2, 3])

beforeEach(() => {
  resetFactDb()
  localStorage.clear()
  fetchMock.mockReset()
  readInput.mockReset()
  vi.stubEnv('VITE_AI_SERVICE_URL', 'https://ai.example.com')
  vi.stubGlobal('fetch', fetchMock)
  setAccessCode('good-code')
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

function Message() {
  const { notice, dismiss } = useNotice()
  return <LiveMessage notice={notice} onDismiss={dismiss} />
}

const show = (options?: Parameters<typeof userEvent.setup>[0]) => {
  const user = userEvent.setup(options)
  render(<NoticeProvider><NotesPanel formBytes={form} /><Message /></NoticeProvider>)
  return user
}
const pdfFile = (name = 'Instructions.pdf') => new File(['%PDF-1.7'], name, { type: 'application/pdf' })
const photo = () => new File(['jpg'], 'letter.jpg', { type: 'image/jpeg' })
const reply = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }))
const list = () => screen.findByRole('list', { name: 'Added for this form' })

async function typeNote(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(screen.getByRole('textbox', { name: 'Type a note' }), text)
  await user.click(screen.getByRole('button', { name: 'Add note' }))
}

describe('Instructions and notes panel', () => {
  it('says in plain words what it is for', () => {
    show()
    expect(screen.getByText('Add the form’s instructions, a letter about it, or a note. It’s read before this form is filled.'))
      .toBeInTheDocument()
    expect(screen.getByText(/kept on this computer\. Photos and scans are sent to the AI once/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add note' })).toBeDisabled()
  })

  it('adds a typed note for this form, lists it as "Your note", and says "Your note is added."', async () => {
    const user = show()
    await typeNote(user, 'Use my maiden name')
    const item = within(await list()).getByRole('listitem')
    expect(item).toHaveTextContent('Your note')
    expect(item).toHaveTextContent('Use my maiden name')
    expect(screen.getByRole('status')).toHaveTextContent('Your note is added.')
    expect(screen.getByRole('textbox', { name: 'Type a note' })).toHaveValue('')
    expect(await instructionsFor(form)).toEqual([{ title: 'Your note', text: 'Use my maiden name', kind: 'note' }])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reads a typed PDF of instructions on this computer, page by page, without the AI', async () => {
    readInput.mockResolvedValue({ text: 'x', pages: ['Box 1 is your name', 'Leave box 9 blank'], skippedPages: 0 })
    const user = show()
    await user.upload(screen.getByLabelText('Add a PDF or photo'), pdfFile())
    const item = within(await list()).getByRole('listitem')
    expect(item).toHaveTextContent('Instructions')
    expect(item).toHaveTextContent('Instructions · 2 pages')
    expect(item).toHaveTextContent('Leave box 9 blank')
    expect(screen.getByRole('status')).toHaveTextContent('Added. It will be read before this form is filled.')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(memoryTable('formNotes')).toMatchObject([{ kind: 'file', title: 'Instructions', pages: [{ page: 1 }, { page: 2 }] }])
  })

  it('has the AI write out the words of a photo', async () => {
    readInput.mockResolvedValue({ images: ['AAA'], skippedPages: 0 })
    fetchMock.mockReturnValueOnce(reply(200, { facts: [], pages: [{ page: 1, text: 'Fill in part 2 only' }] }))
    const user = show()
    await user.upload(screen.getByLabelText('Add a PDF or photo'), photo())
    expect(await list()).toHaveTextContent('letter')
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual({ title: 'letter', images: ['AAA'] })
    expect(await instructionsFor(form)).toEqual([{ title: 'letter', text: 'Fill in part 2 only', page: 1 }])
  })

  it('asks for the access code in the panel before reading a photo when none is saved, then reads it', async () => {
    setAccessCode(null)
    readInput.mockResolvedValue({ images: ['AAA'], skippedPages: 0 })
    fetchMock.mockReturnValueOnce(reply(200, { ok: true }))
      .mockReturnValueOnce(reply(200, { facts: [], pages: [{ page: 1, text: 'Part 2 only' }] }))
    const user = show()
    await user.upload(screen.getByLabelText('Add a PDF or photo'), photo())
    await user.type(await screen.findByRole('textbox', { name: 'Access code' }), 'new-code{Enter}')
    expect(await list()).toHaveTextContent('letter')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('says what to do when no words were found', async () => {
    readInput.mockResolvedValue({ images: ['AAA'], skippedPages: 0 })
    fetchMock.mockReturnValueOnce(reply(200, { facts: [] }))
    const user = show()
    await user.upload(screen.getByLabelText('Add a PDF or photo'), photo())
    expect(await screen.findByText("We couldn't find any words in this file. Try a clearer picture, or write a note."))
      .toHaveAttribute('role', 'alert')
    expect(memoryTable('formNotes')).toHaveLength(0)
  })

  it('says what to pick when the file is not a PDF or a picture', async () => {
    const user = show({ applyAccept: false })
    await user.upload(screen.getByLabelText('Add a PDF or photo'), new File(['x'], 'a.txt', { type: 'text/plain' }))
    expect(await screen.findByText("That file isn't a PDF or a picture. Pick a PDF or a photo.")).toHaveAttribute('role', 'alert')
  })

  describe('her own private numbers from My details', () => {
    const HER_DIGITS = ['123456789', '6789', '987654321', '7654321', 'D1234567', '4567']
    const words = 'Your SSN 123456789. EIN 98-7654321 or 987654321. License D1234567. Child 555-12-3456.'
    const expectHidden = (s: string) => { for (const n of HER_DIGITS) expect(s).not.toContain(n) }
    beforeEach(() => saveDetails({ ...EMPTY_DETAILS, ssn: '123-45-6789', ein: '98-7654321', licenseNumber: 'D1234567' }))

    it('are not kept in the words of an instructions file', async () => {
      readInput.mockResolvedValue({ text: words, pages: [words], skippedPages: 0 })
      const user = show()
      await user.upload(screen.getByLabelText('Add a PDF or photo'), pdfFile())
      await list()
      const kept = JSON.stringify(memoryTable('formNotes'))
      expectHidden(kept)
      expect(kept).toContain('Child [SSN on file]')
    })

    it('are not sent in a photo\'s name or kept in the words the AI writes out', async () => {
      readInput.mockResolvedValue({ images: ['AAA'], skippedPages: 0 })
      fetchMock.mockReturnValueOnce(reply(200, { facts: [], pages: [{ page: 1, text: words }] }))
      const user = show()
      await user.upload(screen.getByLabelText('Add a PDF or photo'), new File(['jpg'], 'EIN 987654321.jpg', { type: 'image/jpeg' }))
      await list()
      expectHidden(String(fetchMock.mock.calls[0][1].body))
      expectHidden(JSON.stringify(memoryTable('formNotes')))
    })

    it('are not kept in a typed note', async () => {
      const user = show()
      await typeNote(user, 'My EIN is 987654321')
      await list()
      expect(await instructionsFor(form)).toEqual([{ title: 'Your note', text: 'My EIN is [EIN on file]', kind: 'note' }])
    })
  })

  it('removes an item', async () => {
    const user = show()
    await typeNote(user, 'Leave section 4 blank')
    await user.click(await screen.findByRole('button', { name: 'Remove Leave section 4 blank' }))
    await waitFor(() => expect(memoryTable('formNotes')).toHaveLength(0))
    expect(screen.queryByRole('list', { name: 'Added for this form' })).not.toBeInTheDocument()
  })
})
