import { useRef, useState } from 'react'
import { useCamera } from './useCamera'
import { videoToSignature } from './canvasGlue'
import { guideStyle } from './guide'
import type { SignatureImage } from './types'
import './signatures.css'

interface Props {
  onDone: (img: SignatureImage) => void
  onBack: () => void
}

const NOTHING_SEEN = "We couldn't see a signature. Use dark ink on white paper, in good light, inside the box."

function ShotPreview({ shot, onKeep, onRetake }: { shot: SignatureImage; onKeep: () => void; onRetake: () => void }) {
  return (
    <div className="sig-step">
      <p>Does this look right?</p>
      <div className="sig-checker"><img src={shot.dataUrl} alt="Your signature" /></div>
      <div className="sig-row">
        <button type="button" className="primary" onClick={onKeep}>Keep it</button>
        <button type="button" onClick={onRetake}>Take again</button>
      </div>
    </div>
  )
}

export function CameraCapture({ onDone, onBack }: Props) {
  const { stream, error, retry } = useCamera()
  const video = useRef<HTMLVideoElement | null>(null)
  const [shot, setShot] = useState<SignatureImage | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  const attach = (el: HTMLVideoElement | null) => {
    video.current = el
    if (el && stream && el.srcObject !== stream) el.srcObject = stream
  }
  const take = () => {
    const img = video.current && videoToSignature(video.current)
    setProblem(img ? null : NOTHING_SEEN)
    setShot(img)
  }

  if (shot) return <ShotPreview shot={shot} onKeep={() => onDone(shot)} onRetake={() => setShot(null)} />

  return (
    <div className="sig-step">
      {error ? <p role="alert" className="sig-error">{error}</p> : (
        <>
          <p>Sign on white paper. Hold it close so the paper fills the blue box, with your signature inside.</p>
          <div className="sig-camera">
            <video ref={attach} autoPlay muted playsInline aria-label="Camera" />
            <div className="sig-guide" style={guideStyle} aria-hidden="true" />
          </div>
          {!stream && <p>Starting the camera…</p>}
          {problem && <p role="alert" className="sig-error">{problem}</p>}
        </>
      )}
      <div className="sig-row">
        {error && <button type="button" className="primary" onClick={retry}>Try again</button>}
        {!error && stream && <button type="button" className="primary" onClick={take}>Take picture</button>}
        <button type="button" onClick={onBack}>Back</button>
      </div>
    </div>
  )
}
