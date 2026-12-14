import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from '../../shared/pdf-ui'
import { PictureButton } from './PictureButton'

/** A step's instruction. It takes focus when the step shows, so she (and a screen reader) start there. */
export function Instruction({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLParagraphElement>(null)
  useEffect(() => { ref.current?.focus() }, [])
  return <p ref={ref} tabIndex={-1} className="photo-instruction">{children}</p>
}

/** "1 page kept." once she used "Add another page". */
export function Kept({ count }: { count: number }) {
  return count > 0 ? <p className="photo-note">{count === 1 ? '1 page kept.' : `${count} pages kept.`}</p> : null
}

/** What went wrong before there was a photo; the camera starts only on Take picture. */
export function ProblemStep({ problem, kept, onCamera, onPicture }: {
  problem: string; kept: number; onCamera: () => void; onPicture: (file: File) => void
}) {
  return (
    <div className="photo-step">
      <Instruction>Take a picture of the paper, or choose one.</Instruction>
      <Kept count={kept} />
      <p role="alert" className="photo-error">{problem}</p>
      <div className="photo-row">
        <Button tone="primary" icon="camera" onClick={onCamera}>Take picture</Button>
        <PictureButton onPicture={onPicture} />
      </div>
    </div>
  )
}
