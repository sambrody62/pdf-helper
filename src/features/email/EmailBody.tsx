import { useEffect, useId, useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { Button } from '../../shared/pdf-ui'
import { fileName } from '../../shared/saveFile'
import { AddressInput } from './AddressInput'
import { formatSize, loadRecent, takeAddresses } from './addresses'
import { EmailError, GOOGLE_WARNING_STEPS, messageFor } from './errors'
import { finishedPdf } from './finishedPdf'
import { loadGis } from './googleAuth'
import { useSendEmail } from './useSendEmail'
import './email.css'

type PdfState =
  | { status: 'loading' }
  | { status: 'ready'; bytes: Uint8Array }
  | { status: 'failed'; message: string }

const clientId = (): string => import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''

function Attachment({ filename, pdf }: { filename: string; pdf: PdfState }) {
  if (pdf.status === 'loading') return <p className="email-file">Getting the PDF ready…</p>
  if (pdf.status === 'failed') return <p className="email-error" role="alert">{pdf.message}</p>
  return <p className="email-file">Attached: {filename} · {formatSize(pdf.bytes.length)}</p>
}

/** Before she has ever sent: say email is off, or what Google's sign-in will look like. */
function SetupNote({ firstTime }: { firstTime: boolean }) {
  if (!clientId()) return <p className="email-error" role="alert">{messageFor(new EmailError('notSetUp'))}</p>
  if (!firstTime) return null
  return <p className="email-file">The first time you press Send email, Google asks you to sign in. {GOOGLE_WARNING_STEPS}</p>
}

/** The finished PDF to attach. Also loads Google's sign-in early, so it opens straight from the click. */
function useAttachment(): PdfState {
  const { state } = useDoc()
  const [pdf, setPdf] = useState<PdfState>({ status: 'loading' })
  const doc = state.doc
  useEffect(() => {
    if (!doc) return
    let alive = true
    finishedPdf(doc).then(
      bytes => { if (alive) setPdf({ status: 'ready', bytes }) },
      e => { if (alive) setPdf({ status: 'failed', message: messageFor(e) }) },
    )
    // A failure here is retried (and explained) when she presses Send email.
    if (clientId()) loadGis().catch(() => undefined)
    return () => { alive = false }
  }, [doc])
  return pdf
}

/** Send → More → Email PDF: the Gmail form inside the Send panel. */
export function EmailBody({ onBack }: { onBack: () => void }) {
  const { state: docState } = useDoc()
  const name = docState.doc?.name ?? 'document.pdf'
  const pdf = useAttachment()
  const [to, setTo] = useState<string[]>([])
  const [typed, setTyped] = useState('')
  const [subject, setSubject] = useState(name.replace(/\.[^.]+$/, ''))
  const [note, setNote] = useState('')
  const [recent] = useState(loadRecent)
  const { state, send } = useSendEmail()
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const filename = fileName(name, '', 'pdf')

  useEffect(() => { box.current?.querySelector('input')?.focus() }, [])

  function onSend() {
    if (pdf.status !== 'ready') return
    const r = takeAddresses(to, typed)
    setTo(r.to)
    setTyped(r.leftover)
    void send({ to: r.to, subject, note, filename, pdfBytes: pdf.bytes, clientId: clientId() }, r.leftover).then(ok => { if (ok) onBack() })
  }

  const sending = state.step === 'sending'
  return (
    <div ref={box} className="email-form" role="group" aria-labelledby={id}>
      <h3 id={id}>Email this PDF</h3>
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
      <SetupNote firstTime={recent.length === 0} />
      {state.step === 'error' && <p className="email-error" role="alert">{state.message}</p>}
      <div className="ph-panel-actions">
        <Button tone="primary" icon="mail" disabled={sending || pdf.status !== 'ready' || !clientId()} onClick={onSend}>
          {sending ? 'Sending…' : 'Send email'}
        </Button>
        <Button tone="quiet" onClick={onBack}>Back</Button>
      </div>
    </div>
  )
}
