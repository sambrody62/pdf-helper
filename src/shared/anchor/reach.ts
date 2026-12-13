/** Where the question card sits beside its box. `free`: no box on screen to point at. */
export type Place = 'right' | 'left' | 'below' | 'above' | 'inline' | 'free'

/** A rectangle on screen, as `getBoundingClientRect` gives it. */
export interface Box { left: number; top: number; right: number; bottom: number; width: number; height: number }

/** A box counts as at the paper's edge when it ends within this share of the paper's width from it. */
const EDGE = 0.07
/** The line never meets the card's rounded top or bottom corner. */
const CORNER = 18

/**
 * How long the thin line from the card to its box is (`--reach`), in px. It runs only through the blank
 * margin beside the paper, so it never crosses printed words or choices: it reaches the box itself only when
 * the box ends at the paper's own margin, else it stops at the paper's edge and the box's highlight does the rest.
 * `x` and `width` are the card's; `pin` is the box's middle, measured from the card's top.
 */
export function reachOf(place: Place, x: number, width: number, pin: number, height: number, field: Box, sheet: Box): number {
  if (pin < CORNER || pin > height - CORNER) return 0
  const near = sheet.width * EDGE
  if (place === 'right' && x >= sheet.right) return x - (field.right >= sheet.right - near ? field.right : sheet.right)
  if (place === 'left' && x + width <= sheet.left) return (field.left <= sheet.left + near ? field.left : sheet.left) - x - width
  return 0
}
