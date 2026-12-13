import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { fetchMock, openWithPdf, reply, resetAll, sentBody } from './testHarness'
import { memoryTable } from '../../shared/factDb.memory.testutil'
import { readDocumentInput } from '../../shared/paperInput'
import { getAccessCode, setAccessCode } from '../../shared/aiService'
import { EMPTY_DETAILS, saveDetails } from '../../shared/myDetails'

vi.mock('../../shared/factDb', () => import('../../shared/factDb.memory.testutil'))
vi.mock('../../shared/paperInput', () => ({ readDocumentInput: vi.fn() }))

const readInput = vi.mocked(readDocumentInput)

beforeEach(() => {
  resetAll()
  readInput.mockReset()
  readInput.mockResolvedValue({ text: 'Case number: 2025FA001234', pages: ['Case number: 2025FA001234'], skippedPages: 0 })
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

const extracted = (facts: { text: string; page?: number }[]) => reply(200, { facts })

describe('Read this document', () => {
  it('sends the words once, then shows "Found N things" so she can remove wrong ones before Done', async () => {
    fetchMock.mockReturnValueOnce(extracted([
      { text: 'Case number: 2025FA001234', page: 1 }, { text: 'Judge: Lee', page: 1 }, { text: 'Junk' },
    ]))
    const user = await openWithPdf('Order.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    const review = await screen.findByRole('group', { name: 'Check these facts' })
    expect(sentBody()).toEqual({ title: 'Order', text: 'Case number: 2025FA001234' })
    expect(review).toHaveTextContent('Found 3 things on Order. Remove any that are wrong.')

    await user.click(within(review).getByRole('button', { name: 'Remove Junk' }))
    expect(review).toHaveTextContent('Found 2 things on Order.')
    await user.click(within(review).getByRole('button', { name: 'Done' }))

    await waitFor(() => expect(memoryTable('facts')).toHaveLength(2))
    expect(memoryTable('facts')).toMatchObject([
      { text: 'Case number: 2025FA001234', page: 1, source: 'Order', edited: false },
      { text: 'Judge: Lee', page: 1, source: 'Order', edited: false },
    ])
    expect(await screen.findByText('Judge: Lee')).toBeInTheDocument()
    expect(screen.queryByText('Junk')).not.toBeInTheDocument()
  })

  it('moves focus to the "Found" line (not the whole list), then back to the read button when done', async () => {
    fetchMock.mockReturnValueOnce(extracted([{ text: 'Judge: Lee' }]))
    const user = await openWithPdf('Order.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    const review = await screen.findByRole('group', { name: 'Check these facts' })
    await waitFor(() => expect(within(review).getByText(/^Found 1 thing on Order/)).toHaveFocus())
    await user.click(within(review).getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Read it again' })).toHaveFocus())
  })

  it('shows a private number as its label and dots, with the lock line under the list', async () => {
    fetchMock.mockReturnValueOnce(extracted([{ text: 'SSN: 123-45-6789' }, { text: 'Judge: Lee' }]))
    const user = await openWithPdf('Order.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    const review = await screen.findByRole('group', { name: 'Check these facts' })
    const row = within(review).getAllByRole('listitem')[0]
    expect(row).toHaveTextContent(/^SSN•••• on file$/)
    expect(review).not.toHaveTextContent('6789')
    expect(review).not.toHaveTextContent('[SSN on file]')
    expect(review).toHaveTextContent('Private numbers are kept only on this device.')
  })

  it('has no lock line when nothing private was found', async () => {
    fetchMock.mockReturnValueOnce(extracted([{ text: 'Judge: Lee' }]))
    const user = await openWithPdf('Order.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    const review = await screen.findByRole('group', { name: 'Check these facts' })
    expect(review).not.toHaveTextContent('Private numbers')
  })

  it('leaves out blank facts from the AI', async () => {
    fetchMock.mockReturnValueOnce(extracted([{ text: '  ' }, { text: 'Judge: Lee' }, { text: '' }]))
    const user = await openWithPdf('Order.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    const review = await screen.findByRole('group', { name: 'Check these facts' })
    expect(review).toHaveTextContent('Found 1 thing on Order.')
    expect(within(review).getAllByRole('listitem')).toHaveLength(1)
    await user.click(within(review).getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(memoryTable('facts')).toHaveLength(1))
  })

  it('fills the panel while she checks: the rest of You comes back after Done', async () => {
    fetchMock.mockReturnValueOnce(extracted([{ text: 'Judge: Lee' }]))
    const user = await openWithPdf('Order.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    const review = await screen.findByRole('group', { name: 'Check these facts' })
    expect(screen.queryByRole('heading', { name: 'Your details' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Order' })).not.toBeInTheDocument()
    await user.click(within(review).getByRole('button', { name: 'Done' }))
    expect(await screen.findByRole('heading', { name: 'Your details' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Order' })).toBeInTheDocument()
  })

  describe('her own private numbers from My details', () => {
    const HER_DIGITS = ['123456789', '6789', '987654321', '7654321', 'D1234567', '4567']
    const paper = 'Mother SSN 123456789. Her business EIN 98-7654321, also 987654321. '
      + 'License D1234567. Father SSN 555-12-3456. Case number: 2025FA001234'
    const saveHer = () => saveDetails({ ...EMPTY_DETAILS, ssn: '123-45-6789', ein: '98-7654321', licenseNumber: 'D1234567' })
    const expectHidden = (s: string) => { for (const n of HER_DIGITS) expect(s).not.toContain(n) }

    it('never go out to the AI or into the kept words of a typed PDF', async () => {
      saveHer()
      readInput.mockResolvedValue({ text: paper, pages: [paper], skippedPages: 0 })
      fetchMock.mockReturnValueOnce(extracted([{ text: 'Her license is D1234567' }]))
      const user = await openWithPdf('Order.pdf')
      await user.click(screen.getByRole('button', { name: 'Read this document' }))
      expect(await screen.findByRole('group', { name: 'Check these facts' })).toHaveTextContent('Her license is •••• on file')
      const sent = sentBody().text as string
      expectHidden(sent)
      expect(sent).toContain('Father SSN [SSN on file]')
      expect(sent).toContain('Case number: 2025FA001234')
      await waitFor(() => expect(memoryTable('pages')).toHaveLength(1))
      expectHidden(JSON.stringify(memoryTable('pages')))
      await user.click(screen.getByRole('button', { name: 'Done' }))
      await waitFor(() => expect(memoryTable('facts')).toHaveLength(1))
      expectHidden(JSON.stringify(memoryTable('facts')))
    })

    it('are not sent in the paper\'s name', async () => {
      saveHer()
      fetchMock.mockReturnValueOnce(extracted([]))
      const user = await openWithPdf('W-2 123-45-6789 EIN 987654321.pdf')
      await user.click(screen.getByRole('button', { name: 'Read this document' }))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expectHidden(JSON.stringify(sentBody()))
    })

    it('are hidden in the words the AI wrote out for a scan', async () => {
      saveHer()
      readInput.mockResolvedValue({ images: ['AAA'], skippedPages: 0 })
      fetchMock.mockReturnValueOnce(reply(200, { facts: [], pages: [{ page: 1, text: paper }] }))
      const user = await openWithPdf('Scan.pdf')
      await user.click(screen.getByRole('button', { name: 'Read this document' }))
      await waitFor(() => expect(memoryTable('pages')).toHaveLength(1))
      expectHidden(JSON.stringify(memoryTable('pages')))
    })
  })

  it('sends pictures for a scan and says when pages were left out', async () => {
    readInput.mockResolvedValue({ images: ['AAA', 'BBB'], skippedPages: 3 })
    fetchMock.mockReturnValueOnce(extracted([{ text: 'Name: Ann Lee' }]))
    const user = await openWithPdf('Scan.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    expect(await screen.findByText(/only read the first 8 pages/i)).toBeInTheDocument()
    expect(sentBody()).toEqual({ title: 'Scan', images: ['AAA', 'BBB'] })
  })

  it('keeps the words of each page of a typed PDF so she can search it', async () => {
    fetchMock.mockReturnValueOnce(extracted([]))
    const user = await openWithPdf('Order.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    await waitFor(() => expect(memoryTable('pages')).toMatchObject([{ page: 1, text: 'Case number: 2025FA001234' }]))
  })

  it('keeps the words the AI wrote out for a photo or scan', async () => {
    readInput.mockResolvedValue({ images: ['AAA'], skippedPages: 0 })
    fetchMock.mockReturnValueOnce(reply(200, { facts: [], pages: [{ page: 1, text: 'Judge: Lee' }] }))
    const user = await openWithPdf('Scan.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    await waitFor(() => expect(memoryTable('pages')).toMatchObject([{ page: 1, text: 'Judge: Lee' }]))
  })

  it('asks for the access code first when none is saved, then reads', async () => {
    setAccessCode(null)
    fetchMock.mockReturnValueOnce(reply(200, { ok: true })).mockReturnValueOnce(extracted([{ text: 'A fact' }]))
    const user = await openWithPdf('Order.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    await user.type(await screen.findByRole('textbox', { name: 'Access code' }), 'new-code{Enter}')
    expect(await screen.findByRole('group', { name: 'Check these facts' })).toHaveTextContent('A fact')
    expect(getAccessCode()).toBe('new-code')
  })

  it('asks for the code again when the service refuses the saved one', async () => {
    fetchMock.mockReturnValueOnce(reply(401, { error: 'code' }))
    const user = await openWithPdf('Order.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    expect(await screen.findByRole('textbox', { name: 'Access code' })).toBeInTheDocument()
  })

  it('says the AI is done for today when the daily limit is used up', async () => {
    fetchMock.mockReturnValueOnce(reply(429, { error: 'cap' }))
    const user = await openWithPdf('Order.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    expect(await screen.findByText(/The AI has done enough/)).toHaveTextContent(
      'The AI has done enough for today. Try again tomorrow, or fill it in yourself.')
  })

  it('says what to do when the paper cannot be opened', async () => {
    readInput.mockRejectedValue(new Error('bad pdf'))
    const user = await openWithPdf('Order.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    expect(await screen.findByText(/couldn't open this paper/i)).toHaveAttribute('role', 'alert')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('says so when the AI found nothing, and Done saves nothing', async () => {
    fetchMock.mockReturnValueOnce(extracted([]))
    const user = await openWithPdf('Order.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    expect(await screen.findByText(/didn't find any facts/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Check these facts' })).not.toBeInTheDocument())
    expect(memoryTable('facts')).toHaveLength(0)
  })

  it('does not save the same fact twice when a paper is read again', async () => {
    fetchMock.mockReturnValueOnce(extracted([{ text: 'A fact' }])).mockReturnValueOnce(extracted([{ text: 'A fact' }]))
    const user = await openWithPdf('Order.pdf')
    await user.click(screen.getByRole('button', { name: 'Read this document' }))
    await user.click(await screen.findByRole('button', { name: 'Done' }))
    await user.click(await screen.findByRole('button', { name: 'Read it again' }))
    await user.click(await screen.findByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Check these facts' })).not.toBeInTheDocument())
    expect(memoryTable('facts')).toHaveLength(1)
  })
})
