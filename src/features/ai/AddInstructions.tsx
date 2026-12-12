import { useEffect, useRef, useState } from 'react'
import { FormInstructions } from '../../shared/FormInstructions'

interface Props { formBytes: Uint8Array | null; onFillAgain: () => void }

/** "Add instructions" in Fill with AI: opens the form's instructions box, then fills again so the AI reads them. */
export function AddInstructions({ formBytes, onFillAgain }: Props) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const moved = useRef(false)
  // Keep the keyboard where she is: into the box when it opens, back to its button when it closes.
  useEffect(() => {
    if (open) box.current?.querySelector<HTMLElement>('input, button')?.focus()
    else if (moved.current) button.current?.focus()
    moved.current = true
  }, [open])
  if (!formBytes) return null
  if (!open) {
    return (
      <div className="ai-actions ai-add-instructions">
        <button type="button" ref={button} onClick={() => setOpen(true)}>Add instructions</button>
      </div>
    )
  }
  return (
    <div ref={box}>
      <FormInstructions formBytes={formBytes} />
      <div className="ai-actions">
        <button type="button" onClick={() => setOpen(false)}>Close instructions</button>
        <button type="button" className="primary" onClick={() => { setOpen(false); onFillAgain() }}>Fill again with these</button>
      </div>
    </div>
  )
}
