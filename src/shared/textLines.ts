// Page text as placed pieces and lines, for naming form boxes.
// Typed blank runs ("Name: ______") are cut out, leaving the words around them.
import { emWidth } from './fontWidths'

/** A piece of page text: start point, width and font size in PDF units (y goes up). */
export interface TextBit { str: string; x: number; y: number; w?: number; h?: number }

/** A TextBit with its width and size known. */
export interface Bit extends TextBit { w: number; h: number }

/** Pieces that touch on one baseline. */
export interface Line { str: string; x1: number; x2: number; y: number; h: number; bits: Bit[] }

const DEFAULT_SIZE = 10
const sizedCache = new WeakMap<TextBit[], Bit[]>()

/** TextBits with a size and width, guessed from Helvetica when not given. */
export function sized(texts: TextBit[]): Bit[] {
  let out = sizedCache.get(texts)
  if (!out) {
    out = texts.map(t => {
      const h = t.h ?? DEFAULT_SIZE
      return { ...t, h, w: t.w ?? emWidth(t.str, 'sans-serif') * h }
    })
    sizedCache.set(texts, out)
  }
  return out
}

interface RawItem { str?: string; transform: number[]; width?: number; height?: number; fontName?: string }
type Styles = Record<string, { fontFamily?: string }>

const RUN = /_{3,}/g
/** Gap allowed between two pieces of one line, in font sizes. */
const JOIN_GAP = 1.2

const upright = ([a, b, c, d]: number[]) => a > 0 && d > 0 && Math.abs(b) < a * 0.01 && Math.abs(c) < d * 0.01

/** One text item → its parts between blank runs, each placed by the share of the width it takes. */
function splitRuns(i: RawItem & { str: string }, family: string): Bit[] {
  const [, , c, d, x, y] = i.transform
  const h = i.height || Math.hypot(c, d)
  const total = emWidth(i.str, family)
  const at = (k: number) => x + (total > 0 ? ((i.width ?? 0) * emWidth(i.str.slice(0, k), family)) / total : 0)
  const bits: Bit[] = []
  const push = (from: number, to: number) => {
    const part = i.str.slice(from, to)
    const start = from + (part.length - part.trimStart().length)
    const end = to - (part.length - part.trimEnd().length)
    if (end > start) bits.push({ str: i.str.slice(start, end), x: at(start), y, w: at(end) - at(start), h })
  }
  let last = 0
  for (const hit of i.str.matchAll(RUN)) {
    push(last, hit.index)
    last = hit.index + hit[0].length
  }
  push(last, i.str.length)
  return bits
}

/** pdf.js text content items → upright TextBits (marked-content items have no text and are skipped). */
export function textBits(items: object[], styles: Styles = {}): Bit[] {
  const out: Bit[] = []
  for (const i of items as RawItem[]) {
    if (typeof i.str !== 'string' || !i.str.trim() || !upright(i.transform)) continue
    out.push(...splitRuns(i as RawItem & { str: string }, styles[i.fontName ?? '']?.fontFamily ?? 'sans-serif'))
  }
  return out
}

/** Where a piece of text ends on the right. */
export const rightEdge = (t: { x: number; w: number }) => t.x + t.w

/** Text pieces joined into lines, top of the page first. */
export function toLines(texts: Bit[]): Line[] {
  const lines: Line[] = []
  for (const t of [...texts].sort((a, b) => a.x - b.x)) {
    const line = lines
      .filter(l => Math.abs(l.y - t.y) <= 0.3 * t.h && t.x >= l.x2 - 2 && t.x - l.x2 <= JOIN_GAP * t.h)
      .sort((a, b) => (t.x - a.x2) - (t.x - b.x2))[0]
    if (!line) {
      lines.push({ str: t.str, x1: t.x, x2: rightEdge(t), y: t.y, h: t.h, bits: [t] })
      continue
    }
    const space = t.x - line.x2 > 0.15 * t.h && !/\s$/.test(line.str) ? ' ' : ''
    line.str += space + t.str
    line.x2 = Math.max(line.x2, rightEdge(t))
    line.bits.push(t)
    // The line's size is that of its longest piece, so one big bracket doesn't make it a heading.
    line.h = line.bits.reduce((a, b) => (b.str.length > a.str.length ? b : a)).h
  }
  return lines.sort((a, b) => b.y - a.y || a.x1 - b.x1)
}

/** [left, bottom, right, top] of a PDF rectangle. */
export const bounds = (r: number[]) => [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])]

/** Middle height of a piece of text: a bit above its baseline. */
export const midY = (t: { y: number; h: number }) => t.y + 0.3 * t.h

/** True when the text's middle sits within the box's height. */
export function inRow(rect: number[], t: { y: number; h: number }): boolean {
  const [, y1, , y2] = bounds(rect)
  const m = midY(t)
  return m >= y1 - 1 && m <= y2 + 1
}

/** True when the text's middle point is inside the box: words printed in another box. */
export function inside(rect: number[], t: { x: number; y: number; w: number; h: number }): boolean {
  const [x1, y1, x2, y2] = bounds(rect)
  const mx = t.x + t.w / 2
  const my = midY(t)
  return mx > x1 && mx < x2 && my > y1 && my < y2
}
