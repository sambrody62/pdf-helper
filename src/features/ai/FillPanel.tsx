import { AccessCodeStep } from '../../shared/AccessCodeStep'
import { usePanels } from '../../shared/panels/PanelContext'
import { useFillSession } from './FillProvider'

const NOTHING = 'Press Fill to fill in this form. Questions show up beside their boxes.'

/** The access code step; once saved, Fill goes on where it stopped. */
function CodeStep() {
  const fill = useFillSession()
  return (
    <>
      <h3 className="ph-step-title">Access code</h3>
      <AccessCodeStep onDone={fill.codeSaved} onCancel={fill.codeCancelled} />
    </>
  )
}

/**
 * The Fill panel: the access code step when the AI needs one, else a short line on what Fill is doing.
 * Questions and answers to check show one at a time beside their boxes, not here.
 */
export function FillPanel() {
  const { panel } = usePanels()
  const fill = useFillSession()
  if (panel?.id === 'fill' && panel.step === 'code') return <CodeStep />
  const s = fill.state
  return (
    <div className="ai-fill">
      <p className="ai-status" role="status">{s.step === 'working' ? s.text : fill.busy ? 'Filling…' : NOTHING}</p>
    </div>
  )
}
