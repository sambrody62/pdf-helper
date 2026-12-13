import { useCallback, useState } from 'react'
import { Dialog } from '../../shared/Dialog'
import { DocumentsPanel } from './DocumentsPanel'
import './documents.css'

/** The "My documents" window without a button: her saved papers and the facts the AI read from them. */
export function DocumentsHost({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="My documents" onClose={onClose} wide>
      <DocumentsPanel onClose={onClose} />
    </Dialog>
  )
}

/** "My documents" button plus its window. */
export function DocumentsButton() {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>My documents</button>
      {open && <DocumentsHost onClose={close} />}
    </>
  )
}
