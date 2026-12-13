import { usePanels } from '../../shared/panels/PanelContext'

interface Props { formBytes: Uint8Array | null; onClose: () => void }

/**
 * "Add instructions" in Fill with AI: closes this window, then opens the
 * Instructions and notes panel. Fill reads them the next time she fills.
 */
export function AddInstructions({ formBytes, onClose }: Props) {
  const { show } = usePanels()
  if (!formBytes) return null
  // The window closes (and hands focus back) first; the panel opens after, so it takes focus.
  const open = () => { onClose(); setTimeout(() => show({ id: 'notes' })) }
  return (
    <div className="ai-actions ai-add-instructions">
      <button type="button" onClick={open}>Add instructions</button>
    </div>
  )
}
