import { useState } from 'react'
import { sentTo } from './addresses'
import { messageFor } from './errors'
import { sendPdfEmail, type Mail } from './send'

export type SendState =
  | { step: 'idle' }
  | { step: 'sending' }
  | { step: 'sent'; message: string }
  | { step: 'error'; message: string }

export function useSendEmail() {
  const [state, setState] = useState<SendState>({ step: 'idle' })

  async function send(mail: Mail, leftover = '') {
    if (leftover) {
      setState({ step: 'error', message: `"${leftover}" doesn't look like an email address. Fix it or delete it, then press Send.` })
      return
    }
    if (mail.to.length === 0) {
      setState({ step: 'error', message: 'Add who to send it to.' })
      return
    }
    setState({ step: 'sending' })
    try {
      await sendPdfEmail(mail)
      setState({ step: 'sent', message: sentTo(mail.to) })
    } catch (e) {
      setState({ step: 'error', message: messageFor(e) })
    }
  }

  return { state, send }
}
