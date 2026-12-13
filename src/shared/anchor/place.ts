import { reachOf, type Box, type Place } from './reach'

export type { Box, Place } from './reach'

/** Where the card goes, in px from the stage's top left, plus its connector (`pin`, `reach`). */
export interface Anchor { left: number; top: number; width: number; maxHeight: number; place: Place; pin: number; reach: number }

/** The visible part of the desk the card must stay inside: above the dock, with a small margin. */
export interface View { top: number; bottom: number; left: number; right: number }

/** The box asked about, its page, and the stage the card is placed in. No box: the card sits free. */
export interface Boxes { field: Box | null; sheet: Box | null; stage: Box }

const GAP = 14
const MARGIN = 12
const WIDTH = 272
const WIDE = 360
/** At this screen width or narrower the card sits inline, right under its box. */
export const PHONE = 620

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, Math.max(low, high)))

/**
 * In the margin beside the paper when there is room, so the card never covers the form; else beside the box,
 * else below or above it. Always inside the visible desk and above the dock. On phones, inline under its box.
 * `height` is the card's full height; `screen` the window's width.
 */
export function placeCard({ field, sheet, stage }: Boxes, view: View, height: number, screen: number): Anchor {
  const maxHeight = view.bottom - view.top
  const at = (x: number, y: number, place: Place, width = WIDTH): Anchor => {
    const pin = field ? field.top + field.height / 2 - y : 0
    const reach = field && sheet ? reachOf(place, x, width, pin, height, field, sheet) : 0
    return { left: x - stage.left, top: y - stage.top, width, maxHeight, place, pin, reach }
  }
  const fitY = (y: number) => clamp(y, view.top, view.bottom - height)
  if (!field || !sheet) {
    const width = Math.min(WIDE, view.right - view.left)
    return at(view.right - width, view.top, 'free', width)
  }
  if (screen <= PHONE) return at(view.left, field.bottom + 8, 'inline', view.right - view.left)
  const margin = view.right - sheet.right - GAP
  if (margin >= WIDTH) return at(sheet.right + GAP, fitY(field.top - 22), 'right', Math.min(margin, WIDE))
  if (field.right + GAP + WIDTH <= view.right) return at(field.right + GAP, fitY(field.top - 22), 'right')
  if (field.left - GAP - WIDTH >= view.left) return at(field.left - GAP - WIDTH, fitY(field.top - 22), 'left')
  const x = clamp(field.left, view.left, view.right - WIDTH)
  if (field.bottom + GAP + height <= view.bottom) return at(x, field.bottom + GAP, 'below')
  if (field.top - GAP - height >= view.top) return at(x, field.top - GAP - height, 'above')
  return at(x, fitY(field.bottom + GAP), 'below')
}

/**
 * A card beside the paper and clear of the dock may use the whole desk height, so open help grows the card
 * (moving it up) instead of scrolling inside it. Only a card that would sit over the dock stops above it.
 */
export function roomy(boxes: Boxes, view: View, desk: Box, dock: Box | null, height: number, screen: number): Anchor {
  const tall = placeCard(boxes, { ...view, bottom: desk.bottom - MARGIN }, height, screen)
  const left = tall.left + boxes.stage.left
  const clear = !dock || left >= dock.right || left + tall.width <= dock.left
  return clear && tall.place !== 'inline' ? tall : placeCard(boxes, view, height, screen)
}

/** The view inside the desk: its visible box less a margin, and never below the top of the dock. */
export function viewOf(desk: Box, deskInnerWidth: number, dock: Box | null): View {
  return {
    top: desk.top + MARGIN, bottom: Math.min(desk.bottom, dock?.top ?? Infinity) - MARGIN,
    left: desk.left + MARGIN, right: desk.left + deskInnerWidth - MARGIN,
  }
}
