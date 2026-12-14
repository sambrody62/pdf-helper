import { useRef } from 'react'
import { Button } from '../../shared/pdf-ui'
import { CameraView } from '../../shared/camera/CameraView'
import { useCamera } from '../../shared/camera/useCamera'
import { videoToPhoto, type Photo } from './photoGlue'
import { PictureButton } from './PictureButton'
import { Instruction, Kept } from './stepParts'

/** A page-shaped guide in the middle of the picture. */
const PAGE_GUIDE = { top: '4%', height: '92%', left: '50%', transform: 'translateX(-50%)', aspectRatio: '8.5 / 11', maxWidth: '92%' }

interface Props {
  /** Pages kept with "Add another page"; the next one is page kept + 1. */
  kept: number
  onPhoto: (photo: Photo | null) => void
  onPicture: (file: File) => void
}

/** The camera with a page guide, and a way to pick a picture from her files instead. */
export function PhotoCamera({ kept, onPhoto, onPicture }: Props) {
  const { stream, error, retry } = useCamera('open a picture of the paper from your files')
  const video = useRef<HTMLVideoElement | null>(null)
  const take = () => onPhoto(video.current && videoToPhoto(video.current))

  return (
    <div className="photo-step">
      <Instruction>{kept > 0 && `Page ${kept + 1}. `}Lay the paper flat and fit it inside the corners.</Instruction>
      <Kept count={kept} />
      {error ? <p role="alert" className="photo-error">{error}</p> : <CameraView stream={stream} videoRef={video} guide={PAGE_GUIDE} />}
      {!error && !stream && <p>Starting the camera…</p>}
      <div className="photo-row">
        {error && <Button tone="primary" onClick={retry}>Try again</Button>}
        {!error && stream && <Button tone="primary" icon="camera" onClick={take}>Take picture</Button>}
        <PictureButton onPicture={onPicture} />
      </div>
    </div>
  )
}
