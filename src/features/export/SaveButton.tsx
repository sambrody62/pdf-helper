import { useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { useSaveRequest } from '../../shared/saveRequest'
import { SaveDialog } from './SaveDialog'
import './export.css'

/** Toolbar "Save": opens "Check before saving". */
export function SaveButton() {
  const { state } = useDoc()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  useSaveRequest(() => setOpen(true))
  if (!state.doc) return null

  function close() {
    setOpen(false)
    button.current?.focus()
  }

  return (
    <>
      <button ref={button} type="button" className="primary" onClick={() => setOpen(true)}>Save</button>
      {open && <SaveDialog doc={state.doc} onClose={close} />}
    </>
  )
}
