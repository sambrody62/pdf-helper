import { useEffect, useRef, useState } from 'react'
import { usePanels } from '../../shared/panels/PanelContext'

interface Props {
  formBytes: Uint8Array | null
  /** Answers or questions are on screen; leaving drops them, so ask first. */
  hasProgress: boolean
  onClose: () => void
}

function Warning({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const stay = useRef<HTMLButtonElement>(null)
  useEffect(() => { stay.current?.focus() }, [])
  return (
    <div className="ai-warning" role="group" aria-label="Add instructions?">
      <p>Your answers so far will be cleared. Press Fill again after adding instructions.</p>
      <div className="ai-actions">
        <button type="button" onClick={onYes}>Continue</button>
        <button type="button" ref={stay} className="primary" onClick={onNo}>Stay</button>
      </div>
    </div>
  )
}

/**
 * "Add instructions" in Fill with AI: closes this window, then opens the
 * Instructions and notes panel. Fill reads them the next time she fills.
 */
export function AddInstructions({ formBytes, hasProgress, onClose }: Props) {
  const { show } = usePanels()
  const [asking, setAsking] = useState(false)
  if (!formBytes) return null
  // The window closes (and hands focus back) first; the panel opens after, so it takes focus.
  const open = () => { onClose(); setTimeout(() => show({ id: 'notes' })) }
  if (asking) return <Warning onYes={open} onNo={() => setAsking(false)} />
  return (
    <div className="ai-actions ai-add-instructions">
      <button type="button" onClick={() => (hasProgress ? setAsking(true) : open())}>Add instructions</button>
    </div>
  )
}
