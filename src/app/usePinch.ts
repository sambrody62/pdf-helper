import { useRef, type TouchEvent } from 'react'

/** Fingers this many px closer than where they started make a pinch. */
const PINCH = 60

const spread = (e: TouchEvent) => {
  const [a, b] = Array.from(e.touches)
  return a && b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0
}

/** True while the browser is zoomed in (she spread two fingers); pinching in then just zooms back out. */
const zoomedIn = () => (window.visualViewport?.scale ?? 1) > 1.01

/**
 * Touch handlers for the desk: two fingers pinching in calls `onPinch` (once per pinch).
 * One finger does nothing; spreading fingers is the browser's own zoom.
 */
export function usePinch(onPinch: () => void) {
  const start = useRef(0)
  return {
    onTouchStart: (e: TouchEvent) => { start.current = zoomedIn() ? 0 : spread(e) },
    onTouchMove: (e: TouchEvent) => {
      const now = spread(e)
      if (start.current && now && start.current - now > PINCH) {
        start.current = 0
        onPinch()
      }
    },
    onTouchEnd: () => { start.current = 0 },
  }
}
