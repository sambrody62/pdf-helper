import { useCallback, useEffect, useState } from 'react'

const noCamera = (instead: string) => `We can't find a camera. You can ${instead} instead.`

/** Plain words for why the camera didn't start; `instead` is the other way she can go ("draw your signature"). */
export function cameraErrorMessage(err: unknown, instead: string): string {
  const name = (err as { name?: string } | null)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'The camera is blocked. Click the camera sign in the address bar, pick Allow, then press Try again.'
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return noCamera(instead)
  if (name === 'NotReadableError') return 'Another app is using the camera. Close it, then press Try again.'
  return `The camera didn't start. Press Try again, or ${instead} instead.`
}

/** Start the camera (back camera if there is one). Stops it when the screen closes. */
export function useCamera(instead: string) {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const media = navigator.mediaDevices
    if (!media?.getUserMedia) { setError(noCamera(instead)); return }
    let alive = true
    let got: MediaStream | null = null
    setError(null)
    media.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false })
      .then(s => {
        got = s
        if (alive) setStream(s)
        else s.getTracks().forEach(t => t.stop())
      })
      .catch(e => { if (alive) setError(cameraErrorMessage(e, instead)) })
    return () => {
      alive = false
      got?.getTracks().forEach(t => t.stop())
    }
  }, [attempt, instead])

  const retry = useCallback(() => setAttempt(n => n + 1), [])
  return { stream, error, retry }
}
