import type { CSSProperties, MutableRefObject } from 'react'
import './camera.css'

interface Props {
  stream: MediaStream | null
  videoRef: MutableRefObject<HTMLVideoElement | null>
  /** Where the guide box sits over the picture (CSS left/top/width/height). */
  guide: CSSProperties
}

/** The live camera with a guide box over it. The box hugs the video, so the guide covers the part that gets kept. */
export function CameraView({ stream, videoRef, guide }: Props) {
  const attach = (el: HTMLVideoElement | null) => {
    videoRef.current = el
    if (el && stream && el.srcObject !== stream) el.srcObject = stream
  }
  return (
    <div className="cam-view">
      <video ref={attach} autoPlay muted playsInline aria-label="Camera" />
      <div className="cam-guide" style={guide} aria-hidden="true" />
    </div>
  )
}
