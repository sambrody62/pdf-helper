import { Button } from '../../shared/pdf-ui'
import { CornerEditor } from './CornerEditor'
import { PhotoCamera } from './PhotoCamera'
import { usePhotoSteps } from './usePhotoSteps'
import './photo.css'

/**
 * Turn a photo of a paper form into the open PDF, all on this device: take it
 * (or use the picture she picked), fix the corners, then "Use this".
 */
export function PhotoPanel({ file }: { file?: File }) {
  const { step, pageNumber, gotPhoto, openPicture, setQuad, addPage, finish, retake } = usePhotoSteps(file)

  if (step.kind === 'busy') return <div className="photo-body"><p role="status">{step.words}</p></div>
  if (step.kind === 'camera') {
    return (
      <div className="photo-body">
        <PhotoCamera page={pageNumber} problem={step.problem} onPhoto={photo => gotPhoto(photo)} onPicture={f => void openPicture(f)} />
      </div>
    )
  }
  return (
    <div className="photo-body photo-step">
      <p>Drag the dots to the corners of the paper.</p>
      <CornerEditor photo={step.photo} quad={step.quad} onChange={setQuad} />
      <div className="photo-row">
        <Button tone="primary" icon="check" onClick={() => void finish()}>Use this</Button>
        <Button icon="plus" onClick={() => void addPage()}>Add another page</Button>
        <Button onClick={retake}>Retake</Button>
      </div>
      <p className="photo-note">The picture stays on this device.</p>
    </div>
  )
}
