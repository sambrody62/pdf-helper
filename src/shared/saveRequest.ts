import { useEffect, useRef } from 'react'

// Lets any feature ask for "Check before saving" without importing export.
const bus = new EventTarget()

/** Ask the Save button to open "Check before saving". */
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
