import type { Box, Rotation } from '../../shared/types'

/** Smallest size (page fraction) a box can be resized to. */
const MIN = 0.01
/** Average Helvetica letter width, as a share of the font size. */
const CHAR_WIDTH = 0.55
export const LINE_HEIGHT = 1.4

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi))

/** Move a box by (dx, dy) page fractions, keeping it on the page. */
export function moveBox(box: Box, dx: number, dy: number): Box {
  return { ...box, x: clamp(box.x + dx, 0, 1 - box.w), y: clamp(box.y + dy, 0, 1 - box.h) }
}

/** Drag the bottom-right corner by (dx, dy) page fractions. */
export function resizeBox(box: Box, dx: number, dy: number, keepShape: boolean): Box {
  if (!keepShape) {
    return { ...box, w: clamp(box.w + dx, MIN, 1 - box.x), h: clamp(box.h + dy, MIN, 1 - box.y) }
  }
  const ratio = box.w / box.h
  const minW = MIN * Math.max(1, ratio)
  const maxW = Math.min(1 - box.x, (1 - box.y) * ratio)
  const w = clamp(box.w + dx, minW, maxW)
  return { ...box, w, h: w / ratio }
}

/** Turn a pointer move on screen into a move on the unturned page. */
export function screenToPage(dx: number, dy: number, rotation: Rotation): [number, number] {
  switch (rotation) {
    case 0: return [dx, dy]
    case 90: return [dy, -dx]
    case 180: return [-dx, -dy]
    case 270: return [-dy, dx]
  }
}

/**
 * Size (page fractions) a text box needs for `text`. `fontSize` is a fraction
 * of page height; `aspect` is page width / height.
 */
export function fitText(text: string, fontSize: number, aspect: number): { w: number; h: number } {
  const lines = text.split('\n')
  const longest = Math.max(1, ...lines.map(l => l.length))
  return {
    w: ((longest * CHAR_WIDTH + 0.6) * fontSize) / aspect,
    h: lines.length * fontSize * LINE_HEIGHT,
  }
}
