import { AccessCodeStep } from '../../../shared/AccessCodeStep'
import { Button } from '../../../shared/pdf-ui'
import { useReadPicture } from './useReadPicture'

/** The words Sam chose for asking before a picture leaves this computer. */
function Ask({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  return (
    <div className="photo-step">
      <p>To fill this form, the AI needs to read the picture. The picture is sent to our AI service to be read. PDF Helper doesn’t keep it.</p>
      <p>If your Social Security number or other private numbers are already written on the paper, cover them before you take the picture.</p>
      <div className="ph-panel-actions">
        <Button tone="primary" onClick={onYes}>Read it</Button>
        <Button tone="quiet" onClick={onNo}>Not now</Button>
      </div>
    </div>
  )
}

/** "Read the picture": ask once, then send the open PDF's photo pages to the AI to read. */
export function ReadPanel() {
  const r = useReadPicture()
  const { step } = r
  if (step.kind === 'ask') return <Ask onYes={r.yes} onNo={r.notNow} />
  if (step.kind === 'code') return <AccessCodeStep onDone={r.again} onCancel={r.cancel} />
  if (step.kind === 'problem') {
    return (
      <div className="photo-step">
        <p role="alert" className="photo-error">{step.problem}</p>
        <p>You can still tap each line to type.</p>
        <div className="ph-panel-actions">
          <Button tone="primary" onClick={r.again}>Try again</Button>
          <Button tone="quiet" onClick={r.cancel}>Close</Button>
        </div>
      </div>
    )
  }
  const words = step.of > 1 ? `Reading page ${step.page} of ${step.of}…` : 'Reading the picture…'
  return <p role="status" className="photo-step">{words}</p>
}
