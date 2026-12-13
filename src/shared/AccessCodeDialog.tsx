import { AccessCodeStep } from './AccessCodeStep'
import { Dialog } from './Dialog'

interface Props {
  /** Called with the code once the service has taken it and it is saved. */
  onDone: (code: string) => void
  onCancel: () => void
}

/** The old window around the access code step, while Fill with AI is still a window (until Stage 6). */
export function AccessCodeDialog({ onDone, onCancel }: Props) {
  return (
    <Dialog title="Access code" onClose={onCancel}>
      <AccessCodeStep onDone={onDone} onCancel={onCancel} />
    </Dialog>
  )
}
