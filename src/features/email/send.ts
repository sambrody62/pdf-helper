import { rememberRecent } from './addresses'
import { EmailError } from './errors'
import { sendGmail } from './gmail'
import { clearToken, getToken } from './googleAuth'
import { buildMimeMessage } from './mime'

/** Gmail's attachment limit. */
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024

export interface Mail {
  to: string[]
  subject: string
  note: string
  filename: string
  pdfBytes: Uint8Array
  clientId: string
}

/** Sign in if needed and send the PDF. Throws EmailError with a plain reason. */
export async function sendPdfEmail(m: Mail): Promise<void> {
  if (!m.clientId) throw new EmailError('notSetUp')
  if (!navigator.onLine) throw new EmailError('offline')
  if (m.pdfBytes.length > MAX_ATTACHMENT_BYTES) throw new EmailError('tooBig')
  const token = await getToken(m.clientId)
  const raw = buildMimeMessage({ to: m.to, subject: m.subject, body: m.note, filename: m.filename, pdfBytes: m.pdfBytes })
  try {
    await sendGmail(token, raw)
  } catch (e) {
    if (e instanceof EmailError && (e.kind === 'expired' || e.kind === 'noPermission')) clearToken()
    throw e
  }
  rememberRecent(m.to)
}
