import { useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { useSaveRequest } from '../../shared/saveRequest'
import { useStillEmpty } from '../../shared/StillEmpty'
import { SaveDialog } from './SaveDialog'
import './export.css'

/** Toolbar "Save": opens "Check before saving". */
export function SaveButton() {
  const { state } = useDoc()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const gate = useStillEmpty('Save anyway', () => setOpen(true))
  useSaveRequest(gate.check)
  if (!state.doc) return null

  function close() {
    setOpen(false)
    button.current?.focus()
  }

  return (
    <>
      <button ref={button} type="button" className="primary" onClick={gate.check}>Save</button>
      {gate.dialog}
      {open && <SaveDialog doc={state.doc} onClose={close} />}
    </>
  )
}
