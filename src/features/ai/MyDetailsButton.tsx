import { useCallback, useState } from 'react'
import { AiDialog } from './AiDialog'
import { DetailsForm } from './DetailsForm'

/** The "My details" window without a button. */
export function MyDetailsHost({ onClose }: { onClose: () => void }) {
  return (
    <AiDialog title="My details" onClose={onClose}>
      <DetailsForm onClose={onClose} />
    </AiDialog>
  )
}

export function MyDetailsButton() {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>My details</button>
      {open && <MyDetailsHost onClose={close} />}
    </>
  )
}
