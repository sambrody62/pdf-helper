import type { CSSProperties } from 'react'

/** How wide a digit is in Helvetica, as a share of the letter size. */
const DIGIT = 0.556
/** The box's left and right border, in px (1 px each). */
const BORDERS = 2

/**
 * Spacing that puts each character in the middle of its own printed box, for a
 * row of `cells` digit boxes `width` px wide written at `font` px. The spacing the
 * browser adds after the last character gets room past the box, cut off from view,
 * so the first digit never scrolls away while she types.
 */
export function combStyle(width: number, cells: number, font: number): CSSProperties {
  const gap = width / cells - DIGIT * font
  const extra = gap / 2 + BORDERS
  return {
    width: `${width + extra}px`, clipPath: `inset(0px ${extra}px 0px 0px)`,
    letterSpacing: `${gap}px`, paddingLeft: `${gap / 2 - BORDERS / 2}px`, paddingRight: 0, fontVariantNumeric: 'tabular-nums',
  }
}
