import { Button } from '../../shared/pdf-ui'
import { CornerEditor } from './CornerEditor'
import { PhotoCamera } from './PhotoCamera'
import { Instruction, Kept, ProblemStep } from './stepParts'
import { usePhotoSteps, type Step } from './usePhotoSteps'
import './photo.css'

interface Props {
  file?: File
  /** Asks about unsaved changes before the new PDF replaces the open one (goes straight on when there are none). */
  askFirst: (go: () => void) => void
}

type Steps = ReturnType<typeof usePhotoSteps>

function Corners({ step, s }: { step: Extract<Step, { kind: 'corners' }>; s: Steps }) {
  return (
    <div className="photo-step">
      <Instruction>Drag the dots to the corners of the paper.</Instruction>
      <Kept count={s.kept} />
      <CornerEditor photo={step.photo} quad={step.quad} onChange={s.setQuad} />
      {step.problem && <p role="alert" className="photo-error">{step.problem}</p>}
      <div className="photo-row">
        <Button tone="primary" icon="check" onClick={() => void s.finish()}>Use this</Button>
        <Button icon="plus" onClick={() => void s.addPage()}>Add another page</Button>
        <Button onClick={s.retake}>Retake</Button>
      </div>
      <p className="photo-note">The picture stays on this device.</p>
    </div>
  )
}

function Body({ s }: { s: Steps }) {
  const { step } = s
  if (step.kind === 'busy') return <p aria-hidden="true">{step.words}</p>
  if (step.kind === 'corners') return <Corners step={step} s={s} />
  if (step.kind === 'problem') return <ProblemStep problem={step.problem} kept={s.kept} onCamera={s.retake} onPicture={f => void s.openPicture(f)} />
  return <PhotoCamera kept={s.kept} onPhoto={photo => s.gotPhoto(photo)} onPicture={f => void s.openPicture(f)} />
}

/**
 * Turn a photo of a paper form into the open PDF, all on this device: take it
 * (or use the picture she picked), fix the corners, then "Use this".
 */
export function PhotoPanel({ file, askFirst }: Props) {
  const s = usePhotoSteps(file, askFirst)
  return (
    <div className="photo-body">
      <p role="status" className="ph-sr">{s.step.kind === 'busy' ? s.step.words : ''}</p>
      <Body s={s} />
    </div>
  )
}
