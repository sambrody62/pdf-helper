import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FormInstructions } from './FormInstructions'
import { memoryTable, resetFactDb } from './factDb.memory.testutil'
import { readDocumentInput } from './paperInput'
import { setAccessCode } from './aiService'
import { instructionsFor } from './formNotes'
import { EMPTY_DETAILS, saveDetails } from './myDetails'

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

const show = () => { const user = userEvent.setup(); render(<FormInstructions formBytes={form} />); return user }
const pdfFile = (name = 'Instructions.pdf') => new File(['%PDF-1.7'], name, { type: 'application/pdf' })
const photo = () => new File(['jpg'], 'letter.jpg', { type: 'image/jpeg' })
const reply = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }))

describe('Add instructions', () => {
  it('says in plain words what it is for', async () => {
    show()
    const box = screen.getByRole('region', { name: 'Instructions for this form' })
    expect(box).toHaveTextContent(
      "Add the form's instructions, a letter about it, or a note. The AI reads them before it fills this form.")
    expect(box).toHaveTextContent('They are kept on this computer. Photos and scans are sent to the AI once to read the words.')
    expect(await within(box).findByText('Nothing added yet.')).toBeInTheDocument()
  })

  it('saves a typed note for this form and lists it', async () => {
    const user = show()
    await user.click(screen.getByRole('button', { name: 'Write a note' }))
    await user.type(screen.getByRole('textbox', { name: 'Your note' }), 'Use my maiden name')
    await user.click(screen.getByRole('button', { name: 'Save note' }))
    const list = await screen.findByRole('list', { name: 'Added for this form' })
    expect(list).toHaveTextContent('Use my maiden name')
    expect(await instructionsFor(form)).toEqual([{ title: 'Your note', text: 'Use my maiden name', kind: 'note' }])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reads a typed PDF on this computer, page by page, without the AI', async () => {
    readInput.mockResolvedValue({ text: 'x', pages: ['Box 1 is your name', 'Leave box 9 blank'], skippedPages: 0 })
    const user = show()
    await user.upload(screen.getByLabelText('Add a PDF or photo'), pdfFile())
    const list = await screen.findByRole('list', { name: 'Added for this form' })
    expect(list).toHaveTextContent('Instructions')
    expect(list).toHaveTextContent('2 pages')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(memoryTable('formNotes')).toMatchObject([{ kind: 'file', title: 'Instructions', pages: [{ page: 1 }, { page: 2 }] }])
  })

  it('has the AI write out the words of a photo', async () => {
    readInput.mockResolvedValue({ images: ['AAA'], skippedPages: 0 })
    fetchMock.mockReturnValueOnce(reply(200, { facts: [], pages: [{ page: 1, text: 'Fill in part 2 only' }] }))
    const user = show()
    await user.upload(screen.getByLabelText('Add a PDF or photo'), photo())
    const list = await screen.findByRole('list', { name: 'Added for this form' })
    expect(list).toHaveTextContent('letter')
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual({ title: 'letter', images: ['AAA'] })
    expect(await instructionsFor(form)).toEqual([{ title: 'letter', text: 'Fill in part 2 only', page: 1 }])
  })

  it('asks for the access code before reading a photo when none is saved', async () => {
    setAccessCode(null)
    readInput.mockResolvedValue({ images: ['AAA'], skippedPages: 0 })
    const user = show()
    await user.upload(screen.getByLabelText('Add a PDF or photo'), photo())
    expect(await screen.findByRole('dialog', { name: 'Access code' })).toBeInTheDocument()
  })

  it('says what to do when no words were found', async () => {
    readInput.mockResolvedValue({ images: ['AAA'], skippedPages: 0 })
    fetchMock.mockReturnValueOnce(reply(200, { facts: [] }))
    const user = show()
    await user.upload(screen.getByLabelText('Add a PDF or photo'), photo())
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "We couldn't find any words in this file. Try a clearer picture, or write a note.")
    expect(memoryTable('formNotes')).toHaveLength(0)
  })

  it('says what to pick when the file is not a PDF or a picture', async () => {
    const user = userEvent.setup({ applyAccept: false })
    render(<FormInstructions formBytes={form} />)
    await user.upload(screen.getByLabelText('Add a PDF or photo'), new File(['x'], 'a.txt', { type: 'text/plain' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("That file isn't a PDF or a picture. Pick a PDF or a photo.")
  })

  describe('her own private numbers from My details', () => {
    const HER_DIGITS = ['123456789', '6789', '987654321', '7654321', 'D1234567', '4567']
    const words = 'Your SSN 123456789. EIN 98-7654321 or 987654321. License D1234567. Child 555-12-3456.'
    const expectHidden = (s: string) => { for (const n of HER_DIGITS) expect(s).not.toContain(n) }
    beforeEach(() => saveDetails({ ...EMPTY_DETAILS, ssn: '123-45-6789', ein: '98-7654321', licenseNumber: 'D1234567' }))

    it('are not kept in the words of a typed PDF', async () => {
      readInput.mockResolvedValue({ text: words, pages: [words], skippedPages: 0 })
      const user = show()
      await user.upload(screen.getByLabelText('Add a PDF or photo'), pdfFile())
      await screen.findByRole('list', { name: 'Added for this form' })
      const kept = JSON.stringify(memoryTable('formNotes'))
      expectHidden(kept)
      expect(kept).toContain('Child [SSN on file]')
    })

    it('are not sent in a photo\'s name or kept in the words the AI writes out', async () => {
      readInput.mockResolvedValue({ images: ['AAA'], skippedPages: 0 })
      fetchMock.mockReturnValueOnce(reply(200, { facts: [], pages: [{ page: 1, text: words }] }))
      const user = show()
      await user.upload(screen.getByLabelText('Add a PDF or photo'),
        new File(['jpg'], 'EIN 987654321.jpg', { type: 'image/jpeg' }))
      await screen.findByRole('list', { name: 'Added for this form' })
      expectHidden(String(fetchMock.mock.calls[0][1].body))
      expectHidden(JSON.stringify(memoryTable('formNotes')))
    })

    it('are not kept in a typed note', async () => {
      const user = show()
      await user.click(screen.getByRole('button', { name: 'Write a note' }))
      await user.type(screen.getByRole('textbox', { name: 'Your note' }), 'My EIN is 987654321')
      await user.click(screen.getByRole('button', { name: 'Save note' }))
      await screen.findByRole('list', { name: 'Added for this form' })
      expect(await instructionsFor(form)).toEqual([{ title: 'Your note', text: 'My EIN is [EIN on file]', kind: 'note' }])
    })
  })

  it('removes an item', async () => {
    const user = show()
    await user.click(screen.getByRole('button', { name: 'Write a note' }))
    await user.type(screen.getByRole('textbox', { name: 'Your note' }), 'Leave section 4 blank')
    await user.click(screen.getByRole('button', { name: 'Save note' }))
    await user.click(await screen.findByRole('button', { name: 'Remove Leave section 4 blank' }))
    await waitFor(() => expect(memoryTable('formNotes')).toHaveLength(0))
    expect(await screen.findByText('Nothing added yet.')).toBeInTheDocument()
  })
})
