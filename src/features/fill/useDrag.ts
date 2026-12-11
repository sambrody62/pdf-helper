import { useRef, type PointerEvent } from 'react'
import type { Rotation } from '../../shared/types'
import { screenToPage } from './geometry'

interface Options {
  rotation: Rotation
  size: { width: number; height: number }
  /** Called when the press starts. */
  onStart: () => void
  /** Total move since the press started, in page fractions. */
  onMove: (dx: number, dy: number) => void
}

/**
 * Pointer handlers for dragging with a mouse, finger or pen. Spread them on
 * the element that is pressed; the pointer is captured so moves keep coming.
 */
export function useDrag({ rotation, size, onStart, onMove }: Options) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null)
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.button !== 0) return
      e.stopPropagation()
      start.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
      // jsdom has no pointer capture.
      e.currentTarget.setPointerCapture?.(e.pointerId)
      onStart()
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const s = start.current
      if (!s || s.id !== e.pointerId) return
      const [dx, dy] = screenToPage(e.clientX - s.x, e.clientY - s.y, rotation)
      onMove(dx / size.width, dy / size.height)
    },
    onPointerUp() { start.current = null },
    onPointerCancel() { start.current = null },
  }
}
