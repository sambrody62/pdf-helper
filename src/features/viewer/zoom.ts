import type { Rotation } from '../../shared/types'
import { outerSize, type Size } from './geometry'

const STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3]
export const MIN_ZOOM = STEPS[0]
export const MAX_ZOOM = STEPS[STEPS.length - 1]

const clampZoom = (z: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z))

export function zoomIn(z: number): number {
  return STEPS.find(s => s > z + 1e-6) ?? MAX_ZOOM
}

export function zoomOut(z: number): number {
  return [...STEPS].reverse().find(s => s < z - 1e-6) ?? MIN_ZOOM
}

/**
 * Zoom that makes the widest page (as shown, after turning) fill `space`
 * CSS px, leaving `gutter` px on each side. `sizes` are pages at zoom 1.
 */
export function fitWidthZoom(space: number, sizes: Size[], rotations: Rotation[], gutter: number): number {
  const widest = Math.max(0, ...sizes.map((s, i) => outerSize(s, rotations[i] ?? 0).width))
  if (space <= 0 || widest <= 0) return 1
  return clampZoom((space - gutter * 2) / widest)
}
