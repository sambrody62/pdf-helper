import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { numberedPdf } from '../../shared/buildPdf.testUtils'
import { saveFile } from '../../shared/saveFile'
import { openPageImages } from './pageImages'
import { act } from 'react'
import { emailAction, live, readySave, renderSendPanel, seen } from './sendPanel.testUtils'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: vi.fn(() => ({ promise: Promise.resolve({ numPages: 2 }), destroy: vi.fn() })),
  renderPage: vi.fn(async () => ({ width: 100, height: 100 })),
  pageAspect: vi.fn(async () => 0.75),
}))
vi.mock('../../shared/saveFile', async importOriginal => ({
  ...(await importOriginal<typeof import('../../shared/saveFile')>()),
  saveFile: vi.fn(),
}))
vi.mock('./pageImages', () => ({
  openPageImages: vi.fn(async () => ({
    count: 2,
    picture: async (i: number) => ({ bytes: new Uint8Array([0xff, 0xd8, i, 0xff, 0xd9]), widthPt: 612, heightPt: 792 }),
    close: () => {},
  })),
}))

beforeEach(() => {
  vi.mocked(saveFile).mockReset().mockImplementation(async (_name, make) => {
    seen.drawnBefore = vi.mocked(openPageImages).mock.calls.length
    seen.blob = await make()
    return true
  })
  vi.mocked(openPageImages).mockClear()
  emailAction.mockClear()
  seen.blob = null
})
afterEach(cleanup)

const savedName = () => vi.mocked(saveFile).mock.lastCall![0]

async function openMore() {
  const user = renderSendPanel(await numberedPdf(2))
  const more = screen.getByRole('button', { name: 'More' })
  expect(more).toHaveAttribute('aria-expanded', 'false')
  await user.click(more)
  expect(more).toHaveAttribute('aria-expanded', 'true')
  return user
}

describe('Send → More', () => {
  it('lists Email PDF, PNG, JPG, Word and See it first, in that order', async () => {
    await openMore()
    const list = screen.getByRole('list', { name: 'More ways to send' })
    expect(within(list).getAllByRole('button').map(b => b.textContent)).toEqual(
      ['Email PDF', 'Save as PNG', 'Save as JPG', 'Save as Word', 'See it first'],
    )
  })

  it('PNG, JPG, Word and See it first wait for the file like Save PDF does', async () => {
    await openMore()
    await readySave()
    act(() => live.dispatch!({ type: 'setField', name: 'Name', value: 'June' }))
    expect(screen.getByRole('button', { name: 'Getting it ready…' })).toBeDisabled()
    for (const name of ['Save as PNG', 'Save as JPG', 'Save as Word', 'See it first']) {
      expect(screen.getByRole('button', { name })).toBeDisabled()
    }
    expect(screen.getByRole('button', { name: 'Email PDF' })).toBeEnabled()
    await readySave()
    expect(screen.getByRole('button', { name: 'Save as PNG' })).toBeEnabled()
  })

  it('PNG opens the "Save as" window before drawing the pictures, then saves them in a zip', async () => {
    const user = await openMore()
    await readySave()
    await user.click(screen.getByRole('button', { name: 'Save as PNG' }))
    await waitFor(() => expect(seen.blob).not.toBeNull())
    expect(savedName()).toBe('lease-filled.zip')
    expect(seen.drawnBefore).toBe(0)
    expect(seen.blob!.type).toBe('application/zip')
    expect(await screen.findByRole('status')).toHaveTextContent('Pictures saved.')
  })

  it('JPG and Word save their own kinds of file', async () => {
    const user = await openMore()
    await readySave()
    await user.click(screen.getByRole('button', { name: 'Save as Word' }))
    await waitFor(() => expect(savedName()).toBe('lease-filled.docx'))
    expect(await screen.findByRole('status')).toHaveTextContent('Word file saved.')
    await user.click(await screen.findByRole('button', { name: 'Save as JPG' }))
    await waitFor(() => expect(savedName()).toBe('lease-filled.zip'))
  })

  it('tells her pictures and Word keep each page as a picture', async () => {
    await openMore()
    expect(screen.getByText(/each page as a picture/i)).toBeInTheDocument()
  })

  it('Email PDF hands over to the email form', async () => {
    const user = await openMore()
    await user.click(screen.getByRole('button', { name: 'Email PDF' }))
    expect(emailAction).toHaveBeenCalledTimes(1)
  })

  it('Email PDF with an empty box asks first, with "Send anyway"', async () => {
    const user = renderSendPanel(await numberedPdf(2), [{ type: 'markLater', names: ['County'] }])
    await user.click(screen.getByRole('button', { name: 'More' }))
    await user.click(screen.getByRole('button', { name: 'Email PDF' }))
    expect(emailAction).not.toHaveBeenCalled()
    expect(screen.getByText('Tap one to fill it in. Or send it as it is.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Send anyway' }))
    expect(emailAction).toHaveBeenCalledTimes(1)
  })

  it('See it first shows each finished page, and Back returns to the choices', async () => {
    const user = await openMore()
    await readySave()
    await user.click(screen.getByRole('button', { name: 'See it first' }))
    expect(await screen.findByRole('img', { name: 'Page 1 of 2' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Page 2 of 2' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('button', { name: 'Save PDF' })).toBeInTheDocument()
  })
})
