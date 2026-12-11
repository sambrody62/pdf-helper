// Page text cut into words and typed blank lines ("Case No. __________").
// pdf.js gives only each text piece's whole width, so a piece that holds both
// a label and underscores is split by the share of the width each part takes
// in the standard font tables (fontWidths.ts).
import { emWidth } from './fontWidths'
import { IDENTITY, times, type Matrix } from './matrix'

/** pdf.js text styles, by font name. */
export type FontStyles = Record<string, { fontFamily?: string }>

/** Words or a blank line: from x1 to x2 across, y is the baseline (y goes up). */
export interface Piece { str: string; x1: number; x2: number; y: number; size: number }

interface RawText { str: string; transform: number[]; width: number; fontName?: string }

const RUN = /_{3,}/g
/** Gap allowed between two parts of one line, in font sizes. */
const JOIN_GAP = 0.5

/** Text that runs left to right (not turned or mirrored). */
const upright = ([a, b, c, d]: Matrix) => a > 0 && d > 0 && Math.abs(b) < a * 0.01 && Math.abs(c) < d * 0.01

/** One text piece, placed by `m`, → its words and its underscore runs, in order. */
function cut(t: RawText, m: Matrix, family: string): { words: Piece[]; runs: Piece[] } {
  const [, , c, d, x, y] = m
  const size = Math.hypot(c, d)
  const total = emWidth(t.str, family)
  const at = (i: number) => x + (total > 0 ? (t.width * emWidth(t.str.slice(0, i), family)) / total : 0)
  const piece = (from: number, to: number): Piece => ({ str: t.str.slice(from, to), x1: at(from), x2: at(to), y, size })
  const words: Piece[] = []
  const runs: Piece[] = []
  let last = 0
  for (const hit of t.str.matchAll(RUN)) {
    if (hit.index > last) words.push(piece(last, hit.index))
    runs.push(piece(hit.index, hit.index + hit[0].length))
    last = hit.index + hit[0].length
  }
  if (last < t.str.length) words.push(piece(last, t.str.length))
  return { words: words.filter(w => w.str.trim()), runs }
}

/** Runs that touch on the same baseline are one line. */
function join(runs: Piece[]): Piece[] {
  const out: Piece[] = []
  for (const r of runs) {
    const prev = out[out.length - 1]
    if (prev && Math.abs(prev.y - r.y) < 1 && r.x1 >= prev.x1 && r.x1 - prev.x2 <= JOIN_GAP * r.size) {
      out[out.length - 1] = { ...prev, str: prev.str + r.str, x2: Math.max(prev.x2, r.x2) }
    } else out.push(r)
  }
  return out
}

/**
 * pdf.js text content → the words on the page and the typed blank lines.
 * `frame` turns PDF units into the units wanted (see matrix.ts shownFrame);
 * text that doesn't read left to right there is skipped.
 */
export function splitText(items: object[], styles: FontStyles, frame: Matrix = IDENTITY): { words: Piece[]; runs: Piece[] } {
  const words: Piece[] = []
  const runs: Piece[] = []
  for (const t of items as RawText[]) {
    if (typeof t.str !== 'string' || !t.str) continue
    const m = times(t.transform as Matrix, frame)
    if (!upright(m)) continue
    const parts = cut(t, m, styles[t.fontName ?? '']?.fontFamily ?? 'sans-serif')
    words.push(...parts.words)
    runs.push(...parts.runs)
  }
  return { words, runs: join(runs) }
}
