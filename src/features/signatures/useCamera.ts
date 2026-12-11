import { useCallback, useEffect, useState } from 'react'

const NO_CAMERA = "We can't find a camera. You can draw your signature instead."

/** Plain words for why the camera didn't start. */
export function cameraErrorMessage(err: unknown): string {
  const name = (err as { name?: string } | null)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'The camera is blocked. Click the camera sign in the address bar, pick Allow, then press Try again.'
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return NO_CAMERA
  if (name === 'NotReadableError') return 'Another app is using the camera. Close it, then press Try again.'
  return "The camera didn't start. Press Try again, or draw your signature instead."
}

/** Start the camera (back camera if there is one). Stops it when the screen closes. */
export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const media = navigator.mediaDevices
    if (!media?.getUserMedia) { setError(NO_CAMERA); return }
    let alive = true
    let got: MediaStream | null = null
    setError(null)
    media.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false })
      .then(s => {
        got = s
        if (alive) setStream(s)
        else s.getTracks().forEach(t => t.stop())
      })
      .catch(e => { if (alive) setError(cameraErrorMessage(e)) })
    return () => {
      alive = false
      got?.getTracks().forEach(t => t.stop())
    }
  }, [attempt])

  const retry = useCallback(() => setAttempt(n => n + 1), [])
  return { stream, error, retry }
}
