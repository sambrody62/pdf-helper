import { EmailError } from './errors'

export const GMAIL_SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'

/** Send a base64url RFC 2822 message through her Gmail. */
export async function sendGmail(token: string, raw: string): Promise<void> {
  let res: Response
  try {
    res = await fetch(GMAIL_SEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw }),
    })
  } catch {
    // fetch only rejects when the request never reached Google.
    throw new EmailError('offline')
  }
  if (res.ok) return
  if (res.status === 401) throw new EmailError('expired')
  if (res.status === 403) throw new EmailError('noPermission')
  if (res.status === 413) throw new EmailError('tooBig')
  throw new EmailError('failed')
}
