import { useEffect, useRef } from 'react'

// Lets any feature ask for the Send panel without importing the app.
const bus = new EventTarget()

/** Ask the workspace to open the Send panel. */
export function requestSave(): void {
  bus.dispatchEvent(new Event('save'))
}

/** Run `onRequest` whenever some part of the app calls `requestSave()`. */
export function useSaveRequest(onRequest: () => void): void {
  const latest = useRef(onRequest)
  latest.current = onRequest
  useEffect(() => {
    const handler = () => latest.current()
    bus.addEventListener('save', handler)
    return () => bus.removeEventListener('save', handler)
  }, [])
}
