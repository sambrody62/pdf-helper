import { useCallback, useState } from 'react'
import { AiDialog } from './AiDialog'
import { DetailsForm } from './DetailsForm'

export function MyDetailsButton() {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>My details</button>
      {open && (
        <AiDialog title="My details" onClose={close}>
          <DetailsForm onClose={close} />
        </AiDialog>
      )}
    </>
  )
}
