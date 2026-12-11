import type { Rotation } from '../../shared/types'

export interface Size { width: number; height: number }
export interface Rect { left: number; top: number; width: number; height: number }

/** Size the page takes on screen once turned by `rotation`. */
export function outerSize(size: Size, rotation: Rotation): Size {
  return rotation === 90 || rotation === 270 ? { width: size.height, height: size.width } : size
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

/**
 * Turn a click at (clientX, clientY) on a page shown inside `rect` (the turned
 * page as it sits on screen) into fractions of the UNROTATED page.
 */
export function clickToFraction(clientX: number, clientY: number, rect: Rect, rotation: Rotation): { x: number; y: number } {
  const u = clamp01((clientX - rect.left) / rect.width)
  const v = clamp01((clientY - rect.top) / rect.height)
  switch (rotation) {
    case 0: return { x: u, y: v }
    case 90: return { x: v, y: 1 - u }
    case 180: return { x: 1 - u, y: 1 - v }
    case 270: return { x: 1 - v, y: u }
  }
}
