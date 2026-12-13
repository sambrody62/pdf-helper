import { usePanels } from '../../shared/panels/PanelContext'

/**
 * "Add instructions" in the Fill panel: opens the Instructions and notes panel in its place.
 * Fill keeps its questions and answers meanwhile, and reads the instructions the next time she presses Fill.
 */
export function AddInstructions() {
  const { show } = usePanels()
  return (
    <div className="ai-actions ai-add-instructions">
      <button type="button" onClick={() => show({ id: 'notes' })}>Add instructions</button>
    </div>
  )
}
