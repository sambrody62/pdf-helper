import { useState } from 'react'
import { useNotice } from '../../shared/notice/NoticeContext'
import { sentTo } from './addresses'
import { canRetry, messageFor } from './errors'
import { sendPdfEmail, type Mail } from './send'

/** `error` is a problem with what she typed; it shows beside the boxes. */
export type SendState =
  | { step: 'idle' }
  | { step: 'sending' }
  | { step: 'error'; message: string }

/**
 * Check the addresses, then send. Success and failed sends show in the live
 * message; a failure that sending again could fix offers Try again.
 * Resolves true once it has been sent.
 */
export function useSendEmail() {
  const [state, setState] = useState<SendState>({ step: 'idle' })
  const { say } = useNotice()

  async function send(mail: Mail, leftover = ''): Promise<boolean> {
    if (leftover) {
      setState({ step: 'error', message: `"${leftover}" doesn't look like an email address. Fix it or delete it, then press Send email.` })
      return false
    }
    if (mail.to.length === 0) {
      setState({ step: 'error', message: 'Add who to send it to.' })
      return false
    }
    setState({ step: 'sending' })
    try {
      await sendPdfEmail(mail)
      setState({ step: 'idle' })
      say({ text: sentTo(mail.to), tone: 'success' })
      return true
    } catch (e) {
      // sendPdfEmail throws EmailError with a plain reason, or anything Google threw.
      setState({ step: 'idle' })
      const action = canRetry(e) ? { label: 'Try again', run: () => void send(mail) } : undefined
      say({ text: messageFor(e), tone: 'error', action })
      return false
    }
  }

  return { state, send }
}
