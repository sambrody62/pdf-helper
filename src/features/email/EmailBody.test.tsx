import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EmailBody } from './index'
import { finishedPdf } from './finishedPdf'
import { sendPdfEmail } from './send'
import { EmailError } from './errors'
import type { OpenDoc } from '../../shared/types'
import { NoticeProvider, useNotice } from '../../shared/notice/NoticeContext'
import { LiveMessage } from '../../shared/pdf-ui'
import { renderWithEscape } from '../../shared/escape/testUtils'

const doc: OpenDoc = { name: 'lease.pdf', bytes: new Uint8Array([9]), pages: [], overlays: [], fields: {}, askedFields: [], laterFields: [], status: {} }

const dispatch = vi.hoisted(() => vi.fn())
vi.mock('../../shared/DocContext', () => ({
  useDoc: () => ({ state: { doc, tool: { kind: 'select' }, selectedOverlayId: null }, dispatch, pdf: null }),
}))
vi.mock('./finishedPdf', () => ({ finishedPdf: vi.fn() }))
vi.mock('./send', () => ({ sendPdfEmail: vi.fn() }))
vi.mock('./googleAuth', () => ({ loadGis: vi.fn(() => Promise.resolve({})) }))

const pdfBytes = new Uint8Array(340 * 1024)
const onBack = vi.fn()

beforeEach(() => {
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'cid')
  vi.mocked(finishedPdf).mockResolvedValue(pdfBytes)
  vi.mocked(sendPdfEmail).mockResolvedValue()
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllEnvs()
  localStorage.clear()
})

function Shown() {
  const { notice, dismiss } = useNotice()
  return <LiveMessage notice={notice} onDismiss={dismiss} />
}

async function openForm() {
  const user = userEvent.setup()
  renderWithEscape(<NoticeProvider><section aria-label="Send"><EmailBody onBack={onBack} /></section><Shown /></NoticeProvider>)
  await screen.findByText(/lease\.pdf · 340 KB/)
  return user
}

const panel = () => screen.getByRole('region', { name: 'Send' })
const sendButton = () => screen.getByRole('button', { name: 'Send email' })

describe('EmailBody', () => {
  it('shows "Email this PDF" with the subject filled in, the attachment, and the cursor in To', async () => {
    await openForm()
    expect(screen.getByRole('heading', { name: 'Email this PDF' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Subject' })).toHaveValue('lease')
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveValue('')
    expect(screen.getByRole('textbox', { name: 'To' })).toHaveFocus()
    expect(finishedPdf).toHaveBeenCalledWith(doc)
  })

  it('asks who to send it to when To is empty, beside the boxes', async () => {
    const user = await openForm()
    await user.click(sendButton())
    expect(within(panel()).getByRole('alert')).toHaveTextContent('Add who to send it to.')
    expect(sendPdfEmail).not.toHaveBeenCalled()
  })

  it('sends the finished PDF, says who it went to in the live message, and goes back', async () => {
    const user = await openForm()
    await user.type(screen.getByRole('textbox', { name: 'To' }), 'mom@x.com{Enter}dad@x.com')
    await user.type(screen.getByRole('textbox', { name: 'Note' }), 'Signed!')
    await user.click(sendButton())
    expect(await screen.findByRole('status')).toHaveTextContent('Sent to mom@x.com and dad@x.com.')
    expect(sendPdfEmail).toHaveBeenCalledWith({
      to: ['mom@x.com', 'dad@x.com'], subject: 'lease', note: 'Signed!',
      filename: 'lease.pdf', pdfBytes, clientId: 'cid',
    })
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenCalledWith({ type: 'markSent' })
  })

  it('reads "Sending…" while it sends', async () => {
    vi.mocked(sendPdfEmail).mockImplementationOnce(() => new Promise(() => {}))
    const user = await openForm()
    await user.type(screen.getByRole('textbox', { name: 'To' }), 'mom@x.com{Enter}')
    await user.click(sendButton())
    expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled()
  })

  it('a failed send shows a plain message with Try again in the live message', async () => {
    vi.mocked(sendPdfEmail).mockRejectedValueOnce(new EmailError('expired'))
    const user = await openForm()
    await user.type(screen.getByRole('textbox', { name: 'To' }), 'mom@x.com{Enter}')
    await user.click(sendButton())
    const message = await screen.findByRole('alert')
    expect(message).toHaveTextContent('Press Try again to sign in again')
    expect(dispatch).not.toHaveBeenCalled()
    await user.click(within(message).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Sent to mom@x.com.')
    expect(sendPdfEmail).toHaveBeenCalledTimes(2)
  })

  it('a send that cannot work again has no Try again, only the X', async () => {
    vi.mocked(sendPdfEmail).mockRejectedValueOnce(new EmailError('tooBig'))
    const user = await openForm()
    await user.type(screen.getByRole('textbox', { name: 'To' }), 'mom@x.com{Enter}')
    await user.click(sendButton())
    const message = await screen.findByRole('alert')
    expect(message).toHaveTextContent('25 MB')
    expect(within(message).queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    expect(within(message).getByRole('button', { name: 'Close message' })).toBeInTheDocument()
  })

  it('says when the PDF could not be made, and turns Send email off', async () => {
    vi.mocked(finishedPdf).mockRejectedValue(new EmailError('noPdf'))
    renderWithEscape(<NoticeProvider><EmailBody onBack={onBack} /></NoticeProvider>)
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't get the PDF ready")
    expect(sendButton()).toBeDisabled()
  })

  it('Back goes back to the Send choices', async () => {
    const user = await openForm()
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('suggests addresses used before', async () => {
    localStorage.setItem('pdf-helper.recent-emails', JSON.stringify(['landlord@y.com']))
    const user = await openForm()
    await user.click(screen.getByRole('button', { name: 'Add landlord@y.com' }))
    expect(screen.getByRole('button', { name: 'Remove landlord@y.com' })).toBeInTheDocument()
  })

  it('does not send when the To box still has an address that looks wrong', async () => {
    const user = await openForm()
    await user.type(screen.getByRole('textbox', { name: 'To' }), 'mom@x.com{Enter}bob@gmail')
    await user.click(sendButton())
    expect(within(panel()).getByRole('alert')).toHaveTextContent(/bob@gmail.*press Send email/)
    expect(sendPdfEmail).not.toHaveBeenCalled()
  })

  it('says right away when email is not turned on, and turns Send email off', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '')
    await openForm()
    expect(screen.getByText(/Email isn.t turned on in this app yet/)).toHaveAttribute('role', 'alert')
    expect(sendButton()).toBeDisabled()
  })

  it('warns about the Google sign-in screen before the first send only', async () => {
    await openForm()
    expect(screen.getByText(/The first time you press Send email.*hasn't verified this app/)).toBeInTheDocument()
    cleanup()
    localStorage.setItem('pdf-helper.recent-emails', JSON.stringify(['landlord@y.com']))
    await openForm()
    expect(screen.queryByText(/hasn't verified this app/)).not.toBeInTheDocument()
  })
})
