import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, type ReactNode } from 'react'
import { DocProvider, useDoc } from '../../shared/DocContext'
import { numberedPdf } from '../../shared/buildPdf.testUtils'
import { saveFile } from '../../shared/saveFile'
import { loadPdf } from '../../shared/pdfjs'
import { requestSave } from '../../shared/saveRequest'
import { openPageImages } from './pageImages'
import { SaveButton, SaveHost } from '.'
import { escapeFromBody, renderWithEscape, ToolLayer } from '../../shared/escape/testUtils'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: vi.fn((bytes: Uint8Array) => ({
    promise: bytes.length > 10 ? Promise.resolve({ numPages: 2 }) : Promise.reject(new Error('bad')),
    destroy: vi.fn(),
  })),
  renderPage: vi.fn(async () => ({ width: 100, height: 100 })),
  pageAspect: vi.fn(async () => 0.75),
}))

vi.mock('../../shared/saveFile', async importOriginal => ({
  ...(await importOriginal<typeof import('../../shared/saveFile')>()),
  saveFile: vi.fn(),
}))

/** What the fake "Save as" window saw: pages drawn before it opened, and the file it got. */
const seen: { drawnBefore: number; blob: Blob | null } = { drawnBefore: 0, blob: null }
const pickAndSave = async (_name: string, make: () => Promise<Blob>) => {
  seen.drawnBefore = vi.mocked(openPageImages).mock.calls.length
  seen.blob = await make()
  return true
}

vi.mock('./pageImages', () => ({
  openPageImages: vi.fn(async () => ({
    count: 2,
    picture: async (i: number) => ({ bytes: new Uint8Array([0xff, 0xd8, i, 0xff, 0xd9]), widthPt: 612, heightPt: 792 }),
    close: () => {},
  })),
}))

function Opener({ bytes, later, bare }: { bytes: Uint8Array; later?: string[]; bare?: boolean }) {
  const { state, dispatch } = useDoc()
  useEffect(() => {
    dispatch({ type: 'open', name: 'lease.pdf', bytes, pageCount: 2 })
    dispatch({ type: 'setField', name: 'Name', value: 'Jane' })
    if (later) dispatch({ type: 'markLater', names: later })
  }, [dispatch, bytes, later])
  return <>{bare ? <SaveHost /> : <SaveButton />}<output aria-label="changed">{String(state.dirty)}</output></>
}

async function openDialog(bytes?: Uint8Array, under: ReactNode = null) {
  const user = userEvent.setup()
  renderWithEscape(<DocProvider>{under}<Opener bytes={bytes ?? (await numberedPdf(2))} /></DocProvider>)
  await user.click(await screen.findByRole('button', { name: 'Save' }))
  const dialog = await screen.findByRole('dialog', { name: 'Check before saving' })
  return { user, dialog }
}

const savedName = () => vi.mocked(saveFile).mock.lastCall![0]

describe('SaveButton', () => {
  beforeEach(() => {
    vi.mocked(saveFile).mockReset().mockImplementation(pickAndSave)
    vi.mocked(openPageImages).mockClear()
    seen.blob = null
  })
  afterEach(cleanup)

  it('shows each finished page before saving', async () => {
    const { dialog } = await openDialog()
    expect(await within(dialog).findByRole('img', { name: 'Page 1 of 2' })).toBeInTheDocument()
    expect(within(dialog).getByRole('img', { name: 'Page 2 of 2' })).toBeInTheDocument()
  })

  it('saves a PDF by default and closes', async () => {
    const { user, dialog } = await openDialog()
    await user.click(await within(dialog).findByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(savedName()).toBe('lease-filled.pdf')
    expect(seen.blob!.type).toBe('application/pdf')
  })

  it('opens the "Save as" window before drawing the pictures, then saves them in a zip', async () => {
    const { user, dialog } = await openDialog()
    await user.click(within(dialog).getByRole('radio', { name: 'Pictures (PNG)' }))
    await user.click(await within(dialog).findByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(savedName()).toBe('lease-filled.zip')
    expect(seen.drawnBefore).toBe(0)
    expect(openPageImages).toHaveBeenCalled()
    expect(seen.blob!.type).toBe('application/zip')
  })

  it('tells her Word pages are pictures, then saves a Word file', async () => {
    const { user, dialog } = await openDialog()
    await user.click(within(dialog).getByRole('radio', { name: 'Word' }))
    expect(within(dialog).getByText(/each page is a picture/i)).toBeInTheDocument()
    await user.click(await within(dialog).findByRole('button', { name: 'Save' }))
    await waitFor(() => expect(saveFile).toHaveBeenCalled())
    expect(savedName()).toBe('lease-filled.docx')
  })

  it('a finished save counts her changes as saved', async () => {
    const { user, dialog } = await openDialog()
    expect(screen.getByLabelText('changed')).toHaveTextContent('true')
    await user.click(await within(dialog).findByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.getByLabelText('changed')).toHaveTextContent('false'))
  })

  it('opens "Check before saving" when another part of the app asks to save first', async () => {
    render(<DocProvider><Opener bytes={await numberedPdf(2)} /></DocProvider>)
    await screen.findByRole('button', { name: 'Save' })
    act(() => requestSave())
    expect(await screen.findByRole('dialog', { name: 'Check before saving' })).toBeInTheDocument()
  })

  it('says which boxes are still empty first, and goes on with "Save anyway"', async () => {
    const user = userEvent.setup()
    render(<DocProvider><Opener bytes={await numberedPdf(2)} later={['County']} /></DocProvider>)
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    const check = screen.getByRole('dialog', { name: '1 box is still empty' })
    expect(screen.queryByRole('dialog', { name: 'Check before saving' })).not.toBeInTheDocument()
    await user.click(within(check).getByRole('button', { name: 'Save anyway' }))
    expect(await screen.findByRole('dialog', { name: 'Check before saving' })).toBeInTheDocument()
  })

  it('checks for empty boxes when another part of the app asks to save, too', async () => {
    render(<DocProvider><Opener bytes={await numberedPdf(2)} later={['County']} /></DocProvider>)
    await screen.findByRole('button', { name: 'Save' })
    act(() => requestSave())
    expect(await screen.findByRole('dialog', { name: '1 box is still empty' })).toBeInTheDocument()
  })

  it('stays open and makes nothing if she cancels the save window', async () => {
    vi.mocked(saveFile).mockResolvedValueOnce(false)
    const { user, dialog } = await openDialog()
    await user.click(within(dialog).getByRole('radio', { name: 'Word' }))
    await user.click(await within(dialog).findByRole('button', { name: 'Save' }))
    await waitFor(() => expect(saveFile).toHaveBeenCalled())
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByLabelText('changed')).toHaveTextContent('true')
    expect(openPageImages).not.toHaveBeenCalled()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Save' })).toBeEnabled())
  })

  it('says so in plain words when the file cannot be made', async () => {
    const { dialog } = await openDialog(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/couldn’t get your file ready/i)
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('closes with Esc or the Close button and puts focus back', async () => {
    const { user } = await openDialog()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(await screen.findByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('is the top Escape layer: it closes even with focus on the page, and a picked tool stays', async () => {
    const tool = vi.fn()
    await openDialog(undefined, <ToolLayer onEscape={tool} />)
    escapeFromBody()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(tool).not.toHaveBeenCalled()
  })

  it('SaveHost has no button of its own and opens on a save request', async () => {
    renderWithEscape(<DocProvider><Opener bytes={await numberedPdf(2)} bare /></DocProvider>)
    await screen.findByLabelText('changed')
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    act(() => requestSave())
    expect(await screen.findByRole('dialog', { name: 'Check before saving' })).toBeInTheDocument()
  })

  it('says so in plain words when the pages cannot be drawn', async () => {
    const user = userEvent.setup()
    render(<DocProvider><Opener bytes={await numberedPdf(2)} /></DocProvider>)
    const button = await screen.findByRole('button', { name: 'Save' })
    const failed = Promise.reject(new Error('x'))
    failed.catch(() => {}) // the dialog attaches its handler later; don't report it as unhandled
    vi.mocked(loadPdf).mockReturnValueOnce({ promise: failed, destroy: vi.fn() } as never)
    await user.click(button)
    const dialog = await screen.findByRole('dialog', { name: 'Check before saving' })
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/couldn’t show your pages/i)
    expect(within(dialog).queryByText(/drawing your pages/i)).not.toBeInTheDocument()
  })

  it('keeps keyboard focus inside the window', async () => {
    const { user, dialog } = await openDialog()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Save' })).toBeEnabled())
    for (let i = 0; i < 6; i++) {
      await user.tab()
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }
    for (let i = 0; i < 6; i++) {
      await user.tab({ shift: true })
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }
  })
})
