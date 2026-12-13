import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EmailButton, EmailHost } from './index'
import { finishedPdf } from './finishedPdf'
import { sendPdfEmail } from './send'
import { EmailError } from './errors'
import type { OpenDoc } from '../../shared/types'
import { renderWithEscape } from '../../shared/escape/testUtils'

const blank: OpenDoc = { name: 'lease.pdf', bytes: new Uint8Array([9]), pages: [], overlays: [], fields: {}, askedFields: [], laterFields: [] }
let doc = blank

vi.mock('../../shared/DocContext', () => ({
  useDoc: () => ({ state: { doc, tool: { kind: 'select' }, selectedOverlayId: null }, dispatch: vi.fn(), pdf: null }),
}))
vi.mock('./finishedPdf', () => ({ finishedPdf: vi.fn() }))
vi.mock('./send', () => ({ sendPdfEmail: vi.fn() }))
vi.mock('./googleAuth', () => ({ loadGis: vi.fn(() => Promise.resolve({})) }))

const pdfBytes = new Uint8Array(340 * 1024)

beforeEach(() => {
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'cid')
  vi.mocked(finishedPdf).mockResolvedValue(pdfBytes)
  vi.mocked(sendPdfEmail).mockResolvedValue()
})

afterEach(() => {
  doc = blank
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllEnvs()
  localStorage.clear()
})

async function openDialog() {
  const user = userEvent.setup()
  renderWithEscape(<EmailButton />)
  await user.click(screen.getByRole('button', { name: 'Email' }))
  await screen.findByText(/lease\.pdf · 340 KB/)
  return user
}

describe('EmailHost', () => {
  it('opens the email window at once, without its button', async () => {
    renderWithEscape(<EmailHost onClose={vi.fn()} />)
    expect(await screen.findByText(/lease\.pdf · 340 KB/)).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Email this PDF' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Email' })).not.toBeInTheDocument()
  })

  it('checks for empty boxes first, and "Go back" closes the host', async () => {
    doc = { ...blank, askedFields: [{ name: 'county', label: 'County' }] }
    const onClose = vi.fn()
    renderWithEscape(<EmailHost onClose={onClose} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Go back' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(finishedPdf).not.toHaveBeenCalled()
  })

  it('Cancel in the email window closes the host', async () => {
    const onClose = vi.fn()
    renderWithEscape(<EmailHost onClose={onClose} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('EmailButton', () => {
  it('opens "Email this PDF" with the subject filled in and the attachment shown', async () => {
    await openDialog()
    expect(screen.getByRole('dialog', { name: 'Email this PDF' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Subject' })).toHaveValue('lease')
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveValue('')
    expect(finishedPdf).toHaveBeenCalledWith(doc)
  })

  it('says which boxes are still empty first, and goes on with "Send anyway"', async () => {
    doc = { ...blank, askedFields: [{ name: 'county', label: 'County' }, { name: 'zip', label: 'ZIP' }] }
    const user = userEvent.setup()
    renderWithEscape(<EmailButton />)
    await user.click(screen.getByRole('button', { name: 'Email' }))
    expect(screen.getByRole('dialog', { name: '2 boxes are still empty' })).toBeInTheDocument()
    expect(finishedPdf).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Send anyway' }))
    expect(await screen.findByRole('dialog', { name: 'Email this PDF' })).toBeInTheDocument()
  })

  it('asks who to send it to when To is empty', async () => {
    const user = await openDialog()
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Add who to send it to.')
    expect(sendPdfEmail).not.toHaveBeenCalled()
  })

  it('sends the finished PDF and says who it went to', async () => {
    const user = await openDialog()
    await user.type(screen.getByRole('textbox', { name: 'To' }), 'mom@x.com{Enter}dad@x.com')
    await user.type(screen.getByRole('textbox', { name: 'Note' }), 'Signed!')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Sent to mom@x.com and dad@x.com.')
    expect(sendPdfEmail).toHaveBeenCalledWith({
      to: ['mom@x.com', 'dad@x.com'], subject: 'lease', note: 'Signed!',
      filename: 'lease.pdf', pdfBytes, clientId: 'cid',
    })
    expect(screen.queryByRole('button', { name: 'Send' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows a plain message when sending fails and lets her try again', async () => {
    vi.mocked(sendPdfEmail).mockRejectedValueOnce(new EmailError('expired'))
    const user = await openDialog()
    await user.type(screen.getByRole('textbox', { name: 'To' }), 'mom@x.com{Enter}')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Press Send to sign in again')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Sent to mom@x.com.')
  })

  it('says when the PDF could not be made', async () => {
    vi.mocked(finishedPdf).mockRejectedValue(new EmailError('noPdf'))
    const user = userEvent.setup()
    renderWithEscape(<EmailButton />)
    await user.click(screen.getByRole('button', { name: 'Email' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't get the PDF ready")
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
  })

  it('closes with Cancel or the Esc key', async () => {
    const user = await openDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Email' }))
    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('suggests addresses used before', async () => {
    localStorage.setItem('pdf-helper.recent-emails', JSON.stringify(['landlord@y.com']))
    const user = await openDialog()
    await user.click(screen.getByRole('button', { name: 'Add landlord@y.com' }))
    expect(screen.getByRole('button', { name: 'Remove landlord@y.com' })).toBeInTheDocument()
  })

  it('does not send when the To box still has an address that looks wrong', async () => {
    const user = await openDialog()
    await user.type(screen.getByRole('textbox', { name: 'To' }), 'mom@x.com{Enter}bob@gmail')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/bob@gmail/)
    expect(sendPdfEmail).not.toHaveBeenCalled()
  })

  it('ignores a PDF still being made from an earlier open', async () => {
    let finishOld: (b: Uint8Array) => void = () => undefined
    vi.mocked(finishedPdf)
      .mockImplementationOnce(() => new Promise(r => { finishOld = r }))
      .mockResolvedValueOnce(pdfBytes)
    const user = userEvent.setup()
    renderWithEscape(<EmailButton />)
    await user.click(screen.getByRole('button', { name: 'Email' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByRole('button', { name: 'Email' }))
    await screen.findByText(/340 KB/)
    finishOld(new Uint8Array(100 * 1024))
    await new Promise(r => setTimeout(r, 0))
    expect(screen.getByText(/340 KB/)).toBeInTheDocument()
  })

  it('says right away when email is not turned on, and turns Send off', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '')
    await openDialog()
    expect(screen.getByRole('alert')).toHaveTextContent("Email isn't turned on in this app yet.")
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
  })

  it('warns about the Google sign-in screen before the first send only', async () => {
    await openDialog()
    expect(screen.getByText(/hasn't verified this app/)).toBeInTheDocument()
    cleanup()
    localStorage.setItem('pdf-helper.recent-emails', JSON.stringify(['landlord@y.com']))
    await openDialog()
    expect(screen.queryByText(/hasn't verified this app/)).not.toBeInTheDocument()
  })

  it('puts focus back on the Email button when the window closes', async () => {
    const user = await openDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Email' })).toHaveFocus()
  })
})
