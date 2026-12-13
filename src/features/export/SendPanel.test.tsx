import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { act } from 'react'
import { PDFDocument, PDFName } from 'pdf-lib'
import { allStreams, numberedPdf, overlay, pageContent, TINY_PNG } from '../../shared/buildPdf.testUtils'
import { saveFile } from '../../shared/saveFile'
import { openPageImages } from './pageImages'
import { live, readySave, renderSendPanel, seen } from './sendPanel.testUtils'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: vi.fn(() => ({ promise: Promise.resolve({ numPages: 2 }), destroy: vi.fn() })),
  renderPage: vi.fn(async () => ({ width: 100, height: 100 })),
  pageAspect: vi.fn(async () => 0.75),
}))
vi.mock('../../shared/saveFile', async importOriginal => ({
  ...(await importOriginal<typeof import('../../shared/saveFile')>()),
  saveFile: vi.fn(),
}))
vi.mock('./pageImages', () => ({ openPageImages: vi.fn() }))

const pickAndSave = async (_name: string, make: () => Promise<Blob>) => {
  seen.drawnBefore = vi.mocked(openPageImages).mock.calls.length
  seen.blob = await make()
  return true
}

beforeEach(() => {
  vi.mocked(saveFile).mockReset().mockImplementation(pickAndSave)
  seen.blob = null
})
afterEach(cleanup)

const savedName = () => vi.mocked(saveFile).mock.lastCall![0]

/** A PDF with a real "Name" box on page 1 of 2. */
async function formPdf() {
  const doc = await PDFDocument.create()
  const page = doc.addPage([300, 400])
  doc.addPage([300, 400])
  doc.getForm().createTextField('Name').addToPage(page, { x: 10, y: 300, width: 200, height: 20 })
  return doc.save()
}

describe('SendPanel', () => {
  it('says what Save PDF does', async () => {
    renderSendPanel(await numberedPdf(2))
    expect(screen.getByText('Save a copy of this form as a PDF. It looks just like the paper, filled in.')).toBeInTheDocument()
  })

  it('Save PDF is greyed and reads "Getting it ready…" while the file is being made', async () => {
    renderSendPanel(await numberedPdf(2))
    expect(screen.getByRole('button', { name: 'Getting it ready…' })).toBeDisabled()
    expect(await readySave()).toBeEnabled()
  })

  it('once the file is ready, one click opens the "Save as" window in the same tick', async () => {
    renderSendPanel(await numberedPdf(2))
    const save = await readySave()
    fireEvent.click(save)
    expect(saveFile).toHaveBeenCalledTimes(1)
    expect(savedName()).toBe('lease-filled.pdf')
    await waitFor(() => expect(seen.blob!.type).toBe('application/pdf'))
  })

  it('reads "Saving…" while it works', async () => {
    vi.mocked(saveFile).mockImplementationOnce(() => new Promise(() => {}))
    const user = renderSendPanel(await numberedPdf(2))
    await user.click(await readySave())
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
  })

  it('a finished save says "PDF saved." in the live message, counts her changes as saved and keeps the panel', async () => {
    const user = renderSendPanel(await numberedPdf(2))
    expect(live.state!.dirty).toBe(true)
    await user.click(await readySave())
    expect(await screen.findByRole('status')).toHaveTextContent('PDF saved.')
    expect(live.state!.dirty).toBe(false)
    expect(screen.getByRole('button', { name: 'Save PDF' })).toBeInTheDocument()
  })

  it('a failed save says so inside the panel and offers Try again in the live message', async () => {
    vi.mocked(saveFile).mockRejectedValueOnce(new Error('disk full'))
    const user = renderSendPanel(await numberedPdf(2))
    await user.click(await readySave())
    const panel = screen.getByRole('complementary', { name: 'Send' })
    expect(await within(panel).findByText('Couldn’t save the PDF. Try again.')).toBeInTheDocument()
    // Read out once, by the live message; the copy in the panel is not a second alert.
    expect(within(panel).queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save the PDF. Try again.')
    expect(within(screen.getByRole('alert')).getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('typing during a long save is not counted as saved', async () => {
    let finish: (ok: boolean) => void = () => {}
    vi.mocked(saveFile).mockImplementationOnce(() => new Promise(r => { finish = r }))
    const user = renderSendPanel(await numberedPdf(2))
    await user.click(await readySave())
    act(() => live.dispatch!({ type: 'setField', name: 'Name', value: 'Jane Q' }))
    await act(async () => finish(true))
    expect(live.state!.dirty).toBe(true)
  })

  it('Back from the still-empty step puts focus on Save PDF', async () => {
    const user = renderSendPanel(await numberedPdf(2), [{ type: 'markLater', names: ['County'] }])
    await user.click(await readySave())
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('button', { name: 'Save PDF' })).toHaveFocus()
  })

  it('makes nothing and stays put when she cancels the "Save as" window', async () => {
    vi.mocked(saveFile).mockResolvedValueOnce(false)
    const user = renderSendPanel(await numberedPdf(2))
    await user.click(await readySave())
    expect(await readySave()).toBeEnabled()
    expect(live.state!.dirty).toBe(true)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('says so in plain words when the file cannot be made', async () => {
    renderSendPanel(new Uint8Array([1, 2, 3]))
    const panel = screen.getByRole('complementary', { name: 'Send' })
    expect(await within(panel).findByRole('alert')).toHaveTextContent(/couldn’t get your file ready/i)
    expect(screen.getByRole('button', { name: /Save PDF|Getting it ready/ })).toBeDisabled()
  })

  it('with empty boxes, Save PDF shows the still-empty step; Back returns, Save anyway saves', async () => {
    const user = renderSendPanel(await numberedPdf(2), [{ type: 'markLater', names: ['County'] }])
    await user.click(await readySave())
    expect(saveFile).not.toHaveBeenCalled()
    expect(screen.getByRole('group', { name: '1 box is still empty.' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Back' }))
    await user.click(await readySave())
    fireEvent.click(screen.getByRole('button', { name: 'Save anyway' }))
    expect(saveFile).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('button', { name: 'Save PDF' })).toBeInTheDocument()
  })

  it('the saved file has her latest typing and her signature', async () => {
    const user = renderSendPanel(await formPdf(), [])
    await readySave()
    const pageId = live.state!.doc!.pages[0].id
    act(() => {
      live.dispatch!({ type: 'setField', name: 'Name', value: 'Jane Q' })
      live.dispatch!({ type: 'addOverlay', overlay: overlay({ kind: 'signature', pageId, dataUrl: TINY_PNG }) })
    })
    expect(screen.getByRole('button', { name: 'Getting it ready…' })).toBeDisabled()
    await user.click(await readySave())
    await waitFor(() => expect(seen.blob).not.toBeNull())
    const saved = await PDFDocument.load(new Uint8Array(await seen.blob!.arrayBuffer()))
    expect(allStreams(saved)).toMatch(/Jane Q|4A616E652051/)
    const page = saved.getPage(0)
    expect(page.node.Resources()?.lookup(PDFName.of('XObject'))?.toString()).toMatch(/Image/)
    expect(pageContent(page)).toMatch(/ Do/)
  })
})
