import { useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { requestSave, useSaveRequest } from '../../shared/saveRequest'
import { useStillEmpty } from '../../shared/StillEmpty'
import { SaveDialog } from './SaveDialog'
import './export.css'

/**
 * Always mounted, no button of its own: any `requestSave()` runs the
 * still-empty check, then opens "Check before saving". Focus goes back to
 * whatever asked when it closes.
 */
export function SaveHost() {
  const { state } = useDoc()
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLElement | null>(null)
  const gate = useStillEmpty('Save anyway', () => setOpen(true))
  useSaveRequest(() => {
    opener.current = document.activeElement as HTMLElement | null
    gate.check()
  })
  if (!state.doc) return null

  function close() {
    setOpen(false)
    opener.current?.focus?.()
  }

  return (
    <>
      {gate.dialog}
      {open && <SaveDialog doc={state.doc} onClose={close} />}
    </>
  )
}

/** "Save" button plus the host it asks. */
export function SaveButton() {
  const { state } = useDoc()
  if (!state.doc) return null
  return (
    <>
      <button type="button" className="primary" onClick={requestSave}>Save</button>
      <SaveHost />
    </>
  )
}
