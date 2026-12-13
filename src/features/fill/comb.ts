import type { CSSProperties } from 'react'

/** How wide a digit is in Helvetica, as a share of the letter size. */
const DIGIT = 0.556

/**
 * Spacing that puts each character in the middle of its own printed box, for a
 * row of `cells` digit boxes `width` px wide written at `font` px.
 */
export function combStyle(width: number, cells: number, font: number): CSSProperties {
  const gap = width / cells - DIGIT * font
  return { letterSpacing: `${gap}px`, paddingLeft: `${gap / 2}px`, paddingRight: 0, fontVariantNumeric: 'tabular-nums' }
}
