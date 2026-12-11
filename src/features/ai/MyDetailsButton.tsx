import { useCallback, useState } from 'react'
import { AiDialog } from './AiDialog'
import { DetailsForm } from './DetailsForm'
import { useHelperOnline } from './useHelperOnline'

const HELPER_OFF = '“Fill with AI” needs the AI helper, and it\'s off right now. Open the Terminal app to turn it on.'

function MyDetailsPanel({ onClose }: { onClose: () => void }) {
  const online = useHelperOnline()
  return <DetailsForm onClose={onClose} note={online === false ? HELPER_OFF : undefined} />
}

export function MyDetailsButton() {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>My details</button>
      {open && (
        <AiDialog title="My details" onClose={close}>
          <MyDetailsPanel onClose={close} />
        </AiDialog>
      )}
    </>
  )
}
