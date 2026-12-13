import { useEffect, useId, useRef, useState } from 'react'
import { AddressInput } from './AddressInput'
import { formatSize, loadRecent, takeAddresses } from './addresses'
import { EmailError, GOOGLE_WARNING_STEPS, messageFor } from './errors'
import { useSendEmail, type SendState } from './useSendEmail'
import { useEscapeLayer } from '../../shared/escape/EscapeContext'
import './email.css'

export type PdfState =
  | { status: 'loading' }
  | { status: 'ready'; bytes: Uint8Array }
  | { status: 'failed'; message: string }

interface Props {
  filename: string
  subject: string
  pdf: PdfState
  clientId: string
  onClose: () => void
}

function Attachment({ filename, pdf }: { filename: string; pdf: PdfState }) {
  if (pdf.status === 'loading') return <p className="email-file">Getting the PDF ready…</p>
  if (pdf.status === 'failed') return <p className="email-error" role="alert">{pdf.message}</p>
  return <p className="email-file">Attached: {filename} · {formatSize(pdf.bytes.length)}</p>
}

/** Before she has ever sent: say email is off, or what Google's sign-in will look like. */
function SetupNote({ clientId, firstTime }: { clientId: string; firstTime: boolean }) {
  if (!clientId) return <p className="email-error" role="alert">{messageFor(new EmailError('notSetUp'))}</p>
  if (!firstTime) return null
  return <p className="email-file">The first time you press Send, Google asks you to sign in. {GOOGLE_WARNING_STEPS}</p>
}

interface Actions { state: SendState; canSend: boolean; onSend: () => void; onClose: () => void }

function DialogActions({ state, canSend, onSend, onClose }: Actions) {
  if (state.step === 'sent') {
    return <div className="email-actions"><button type="button" className="primary" onClick={onClose}>Done</button></div>
  }
  const sending = state.step === 'sending'
  return (
    <div className="email-actions">
      <button type="button" onClick={onClose}>Cancel</button>
      <button type="button" className="primary" disabled={sending || !canSend} onClick={onSend}>
        {sending ? 'Sending…' : 'Send'}
      </button>
    </div>
  )
}

export function EmailDialog({ filename, subject: startSubject, pdf, clientId, onClose }: Props) {
  const [to, setTo] = useState<string[]>([])
  const [typed, setTyped] = useState('')
  const [subject, setSubject] = useState(startSubject)
  const [note, setNote] = useState('')
  const [recent] = useState(loadRecent)
  const { state, send } = useSendEmail()
  const id = useId()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => { box.current?.querySelector('input')?.focus() }, [])
  useEscapeLayer('dialog', true, onClose)

  function onSend() {
    if (pdf.status !== 'ready') return
    const r = takeAddresses(to, typed)
    setTo(r.to)
    setTyped(r.leftover)
    void send({ to: r.to, subject, note, filename, pdfBytes: pdf.bytes, clientId }, r.leftover)
  }

  return (
    <div className="email-backdrop">
      <div ref={box} className="email-dialog" role="dialog" aria-modal="true" aria-labelledby={id}>
        <h2 id={id}>Email this PDF</h2>
        {state.step === 'sent' ? (
          <p className="email-ok" role="status">{state.message}</p>
        ) : (
          <>
            <AddressInput to={to} typed={typed} recent={recent} onChange={setTo} onTyped={setTyped} />
            <div>
              <label htmlFor={`${id}-subject`}>Subject</label>
              <input id={`${id}-subject`} value={subject} onChange={e => setSubject(e.target.value)} />
            </div>
            <div>
              <label htmlFor={`${id}-note`}>Note</label>
              <textarea id={`${id}-note`} value={note} onChange={e => setNote(e.target.value)} />
            </div>
            <Attachment filename={filename} pdf={pdf} />
            <SetupNote clientId={clientId} firstTime={recent.length === 0} />
            {state.step === 'error' && <p className="email-error" role="alert">{state.message}</p>}
          </>
        )}
        <DialogActions state={state} canSend={pdf.status === 'ready' && clientId !== ''} onSend={onSend} onClose={onClose} />
      </div>
    </div>
  )
}
