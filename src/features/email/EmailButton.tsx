import { useEffect, useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { fileName } from '../../shared/saveFile'
import { useStillEmpty } from '../../shared/StillEmpty'
import { EmailDialog, type PdfState } from './EmailDialog'
import { messageFor } from './errors'
import { finishedPdf } from './finishedPdf'
import { loadGis } from './googleAuth'

const clientId = (): string => import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''

/** The email window without a button. It checks for empty boxes first; going back closes it. */
export function EmailHost({ onClose }: { onClose: () => void }) {
  const { state } = useDoc()
  const [pdf, setPdf] = useState<PdfState | null>(null)
  const openCount = useRef(0)
  const started = useRef(false)
  const doc = state.doc

  function open() {
    if (!doc) return
    const mine = ++openCount.current
    const settle = (next: PdfState) => setPdf(p => (p && mine === openCount.current ? next : p))
    setPdf({ status: 'loading' })
    finishedPdf(doc).then(
      bytes => settle({ status: 'ready', bytes }),
      e => settle({ status: 'failed', message: messageFor(e) }),
    )
    // Load Google's sign-in early so the sign-in window opens straight from the Send click.
    // A failure here is retried (and explained) when she presses Send.
    if (clientId()) loadGis().catch(() => undefined)
  }

  const gate = useStillEmpty('Send anyway', open, onClose)
  useEffect(() => {
    if (started.current) return
    started.current = true
    gate.check()
  })

  return (
    <>
      {gate.dialog}
      {doc && pdf && (
        <EmailDialog
          filename={fileName(doc.name, '', 'pdf')}
          subject={doc.name.replace(/\.[^.]+$/, '')}
          pdf={pdf}
          clientId={clientId()}
          onClose={() => { setPdf(null); onClose() }}
        />
      )}
    </>
  )
}

/** "Email" button plus its window. */
export function EmailButton() {
  const { state } = useDoc()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)

  function close() {
    setOpen(false)
    button.current?.focus()
  }

  return (
    <>
      <button ref={button} type="button" onClick={() => setOpen(true)} disabled={!state.doc}>Email</button>
      {open && <EmailHost onClose={close} />}
    </>
  )
}
