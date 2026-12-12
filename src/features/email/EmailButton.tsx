import { useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { fileName } from '../../shared/saveFile'
import { useStillEmpty } from '../../shared/StillEmpty'
import { EmailDialog, type PdfState } from './EmailDialog'
import { messageFor } from './errors'
import { finishedPdf } from './finishedPdf'
import { loadGis } from './googleAuth'

const clientId = (): string => import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''

export function EmailButton() {
  const { state } = useDoc()
  const [pdf, setPdf] = useState<PdfState | null>(null)
  const openCount = useRef(0)
  const button = useRef<HTMLButtonElement>(null)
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

  const gate = useStillEmpty('Send anyway', open)

  function close() {
    setPdf(null)
    button.current?.focus()
  }

  return (
    <>
      <button ref={button} type="button" onClick={gate.check} disabled={!doc}>Email</button>
      {gate.dialog}
      {doc && pdf && (
        <EmailDialog
          filename={fileName(doc.name, '', 'pdf')}
          subject={doc.name.replace(/\.[^.]+$/, '')}
          pdf={pdf}
          clientId={clientId()}
          onClose={close}
        />
      )}
    </>
  )
}
