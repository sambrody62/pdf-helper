import { usePanels } from '../../shared/panels/PanelContext'
import { Button } from '../../shared/pdf-ui'

/**
 * "Add instructions" in the Fill panel: opens the Instructions and notes panel in its place.
 * Fill keeps its questions and answers meanwhile, and reads the instructions the next time she presses Fill.
 */
export function AddInstructions() {
  const { show } = usePanels()
  return (
    <div className="ai-actions ai-add-instructions">
      <Button tone="quiet" onClick={() => show({ id: 'notes' })}>Add instructions</Button>
    </div>
  )
}
