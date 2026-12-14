import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { DocProvider, useDoc } from '../../../shared/DocContext'
import { NoticeProvider, useNotice } from '../../../shared/notice/NoticeContext'
import { PanelProvider, usePanels } from '../../../shared/panels/PanelContext'
import { AiServiceError } from '../../../shared/aiService'
import * as service from '../../../shared/aiService'
import type { OpenDoc } from '../../../shared/types'
import { photoPdf } from '../imagePdf'
import { tinyJpeg } from '../jpeg.testutil'
import { ReadPanel } from './ReadPanel'

vi.mock('./readGlue', () => ({ pictureToSend: vi.fn(async () => 'IMG') }))
vi.mock('../../../shared/pdfjs', () => ({ loadPdf: () => ({ promise: new Promise(() => {}), destroy: vi.fn() }) }))
vi.mock('../../../shared/aiService', async orig => ({ ...(await orig()), readPage: vi.fn(), checkCode: vi.fn(async () => true) }))

const line = { x1: 0.1, x2: 0.5, y: 0.5, room: 0.03 }
const reply = { lines: [{ id: '1', label: 'Name', section: '', kind: 'text' as const, whose: 'hers' as const }], boxes: [] }
const seen: { doc: OpenDoc | null; panel: string | null; notice: string | null } = { doc: null, panel: null, notice: null }

function Harness({ bytes }: { bytes: Uint8Array }) {
  const { state, dispatch } = useDoc()
  const { panel, show } = usePanels()
  const { notice } = useNotice()
  useEffect(() => { dispatch({ type: 'open', name: 'a (photo).pdf', bytes, pageCount: 1 }); show({ id: 'read' }) }, [dispatch, show, bytes])
  seen.doc = state.doc
  seen.panel = panel?.id ?? null
  seen.notice = notice?.text ?? null
  return state.doc && panel?.id === 'read' ? <ReadPanel /> : null
}

async function setup() {
  const bytes = await photoPdf([{ jpeg: tinyJpeg(), aspect: 0.77, lines: [line] }])
  render(<DocProvider><NoticeProvider><PanelProvider><Harness bytes={bytes} /></PanelProvider></NoticeProvider></DocProvider>)
  return userEvent.setup()
}

beforeEach(() => {
  localStorage.clear()
  service.setAccessCode('code-1')
  vi.mocked(service.readPage).mockReset().mockResolvedValue(reply)
})
afterEach(() => localStorage.clear())

describe('ReadPanel', () => {
  it('asks first, in plain words, and sends nothing on Not now', async () => {
    const user = await setup()
    expect(await screen.findByText('To fill this form, the AI needs to read the picture. The picture is sent to our AI service to be read. PDF Helper doesn’t keep it.')).toBeInTheDocument()
    expect(screen.queryByText(/not kept/)).not.toBeInTheDocument()
    expect(screen.getByText(/If your Social Security number or other private numbers are already written on the paper, cover them before you take the picture\./)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Not now' }))
    expect(seen.panel).toBeNull()
    expect(localStorage.getItem('pdf-helper.read-pictures')).toBe('no')
    expect(service.readPage).not.toHaveBeenCalled()
  })

  it('on Read it, reads each page, keeps the reading with the PDF and says it is ready to fill', async () => {
    const user = await setup()
    await user.click(await screen.findByRole('button', { name: 'Read it' }))
    await waitFor(() => expect(seen.panel).toBeNull())
    expect(service.readPage).toHaveBeenCalledWith({ image: 'IMG', lines: [{ id: '1', x: 0.1, y: 0.47, w: 0.4, h: 0.03 }] }, expect.anything())
    expect(seen.doc?.photoRead).toEqual({ 0: { lines: [{ label: 'Name', section: '', kind: 'text', whose: 'hers' }], boxes: [] } })
    expect(seen.notice).toBe('The picture is read. Press Fill to fill it in.')
    expect(localStorage.getItem('pdf-helper.read-pictures')).toBe('yes')
  })

  it('reads at once, without asking again, once she said yes', async () => {
    localStorage.setItem('pdf-helper.read-pictures', 'yes')
    await setup()
    await waitFor(() => expect(seen.doc?.photoRead?.[0]).toBeTruthy())
    expect(screen.queryByRole('button', { name: 'Read it' })).not.toBeInTheDocument()
  })

  it('asks for the access code when the AI needs it, then goes on', async () => {
    vi.mocked(service.readPage).mockRejectedValueOnce(new AiServiceError('code'))
    const user = await setup()
    await user.click(await screen.findByRole('button', { name: 'Read it' }))
    await user.type(await screen.findByLabelText('Access code'), 'new-code')
    await user.click(screen.getByRole('button', { name: 'Save code' }))
    await waitFor(() => expect(seen.doc?.photoRead?.[0]).toBeTruthy())
    expect(service.readPage).toHaveBeenCalledTimes(2)
  })

  it('says plainly when it can’t read the picture, offers Try again, and tapping to type still works', async () => {
    vi.mocked(service.readPage).mockRejectedValueOnce(new AiServiceError('offline'))
    const user = await setup()
    await user.click(await screen.findByRole('button', { name: 'Read it' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't reach the AI. Check that you're on the internet, then try again.")
    expect(screen.getByText('You can still tap each line to type.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(seen.doc?.photoRead?.[0]).toBeTruthy())
  })
})
