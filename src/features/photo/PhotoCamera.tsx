import { useRef, type ChangeEvent } from 'react'
import { Button } from '../../shared/pdf-ui'
import { CameraView } from '../../shared/camera/CameraView'
import { useCamera } from '../../shared/camera/useCamera'
import { videoToPhoto, type Photo } from './photoGlue'

/** A page-shaped guide in the middle of the picture. */
const PAGE_GUIDE = { top: '4%', height: '92%', left: '50%', transform: 'translateX(-50%)', aspectRatio: '8.5 / 11', maxWidth: '92%' }

interface Props {
  /** Which page she is taking: 2 and up after "Add another page". */
  page: number
  problem?: string
  onPhoto: (photo: Photo | null) => void
  onPicture: (file: File) => void
}

/** The camera with a page guide, and a way to pick a picture from her files instead. */
export function PhotoCamera({ page, problem, onPhoto, onPicture }: Props) {
  const { stream, error, retry } = useCamera('open a picture of the paper from your files')
  const video = useRef<HTMLVideoElement | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const take = () => onPhoto(video.current && videoToPhoto(video.current))
  const picked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) onPicture(file)
  }

  return (
    <div className="photo-step">
      <p>{page > 1 && `Page ${page}. `}Lay the paper flat and fit it inside the corners.</p>
      {error ? <p role="alert" className="photo-error">{error}</p> : <CameraView stream={stream} videoRef={video} guide={PAGE_GUIDE} />}
      {!error && !stream && <p>Starting the camera…</p>}
      {problem && <p role="alert" className="photo-error">{problem}</p>}
      <div className="photo-row">
        {error && <Button tone="primary" onClick={retry}>Try again</Button>}
        {!error && stream && <Button tone="primary" icon="camera" onClick={take}>Take picture</Button>}
        <Button icon="folder" onClick={() => input.current?.click()}>Choose a picture</Button>
      </div>
      <input ref={input} type="file" accept="image/*" aria-label="Choose a picture of the paper" hidden onChange={picked} />
    </div>
  )
}
