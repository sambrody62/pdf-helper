import { useCallback, useState } from 'react'
import { Dialog } from '../../shared/Dialog'
import { DocumentsPanel } from './DocumentsPanel'
import './documents.css'

/** Toolbar "My documents": her saved papers and the facts the AI read from them. */
export function DocumentsButton() {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>My documents</button>
      {open && (
        <Dialog title="My documents" onClose={close} wide>
          <DocumentsPanel onClose={close} />
        </Dialog>
      )}
    </>
  )
}
