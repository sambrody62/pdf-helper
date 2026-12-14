// Blank lines drawn as lines, not typed: Word saves "Case No. ____" and
// underlined spaces as thin filled bars. Read from pdf.js's list of drawing
// steps. Lines that meet an up-and-down line are table borders, not blanks.
// The up-and-down lines are kept too: a label never reaches across one.
import { OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { IDENTITY, apply, times, type Matrix } from './matrix'

/** A blank line: from x1 to x2 across, y is its top edge (y goes up); `size` is the writing size when known (a line found in a photo). */
export interface Rule { x1: number; x2: number; y: number; size?: number }

interface OpList { fnArray: number[]; argsArray: unknown[] }
interface Bounds { x1: number; y1: number; x2: number; y2: number }

/** Path step codes inside a pdf.js constructPath (its DrawOPS). */
const MOVE = 0
const STEP_SIZE = [2, 2, 6, 4, 0]
const FILLS = new Set<number>([OPS.fill, OPS.eoFill])
const STROKES = new Set<number>([OPS.stroke, OPS.closeStroke])
const BOTH = new Set<number>([OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke])
/** Lines lighter than this (0 black, 1 white) are dividers on statements and reports, not blanks. */
const LIGHT = 0.7
const THIN = 3
const MIN_LONG = 18
const MIN_TALL = 8
const TOUCH = 3

/** Each part of a path (from one move to the next) as a box in page units. */
function shapes(data: ArrayLike<number>, m: Matrix): Bounds[] {
  const out: Bounds[] = []
  let cur: Bounds | null = null
  for (let i = 0; i < data.length;) {
    const op = data[i++]
    const n = STEP_SIZE[op] ?? 0
    if (op === MOVE && cur) { out.push(cur); cur = null }
    for (let k = 0; k + 1 < n; k += 2) {
      const [px, py] = apply(m, data[i + k], data[i + k + 1])
      cur = cur
        ? { x1: Math.min(cur.x1, px), y1: Math.min(cur.y1, py), x2: Math.max(cur.x2, px), y2: Math.max(cur.y2, py) }
        : { x1: px, y1: py, x2: px, y2: py }
    }
    i += n
  }
  if (cur) out.push(cur)
  return out
}

/** Ink: how light its colour is (0 black, 1 white) and how see-through (1 solid). */
interface Ink { light: number; alpha: number }
/** Drawing state: placement and the fill and stroke ink. */
interface State { m: Matrix; fill: Ink; stroke: Ink }

const SOLID_BLACK: Ink = { light: 0, alpha: 1 }

/** pdf.js gives every colour as "#rrggbb"; anything else (a pattern) counts as black. */
function lightness(hex: unknown): number {
  const m = typeof hex === 'string' ? /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex) : null
  if (!m) return 0
  const [r, g, b] = m.slice(1).map(v => parseInt(v, 16) / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** How light the ink looks on white paper. */
const shown = (ink: Ink) => 1 - ink.alpha * (1 - ink.light)
const dark = (ink: Ink) => shown(ink) <= LIGHT

function inked(paint: number, s: State): boolean {
  return (FILLS.has(paint) && dark(s.fill)) || (STROKES.has(paint) && dark(s.stroke))
    || (BOTH.has(paint) && (dark(s.fill) || dark(s.stroke)))
}

/** A graphics state's see-through settings: ca for fills, CA for strokes. */
function withAlpha(s: State, entries: unknown): State {
  if (!Array.isArray(entries)) return s
  let next = s
  for (const [key, value] of entries as [string, unknown][]) {
    if (typeof value !== 'number') continue
    if (key === 'ca') next = { ...next, fill: { ...next.fill, alpha: value } }
    if (key === 'CA') next = { ...next, stroke: { ...next.stroke, alpha: value } }
  }
  return next
}

/** The drawing state after one step that changes it, or null for any other step. */
function step(fn: number, args: unknown[] | null, s: State): State | null {
  if (fn === OPS.transform) return { ...s, m: times(args as Matrix, s.m) }
  if (fn === OPS.setFillRGBColor) return { ...s, fill: { ...s.fill, light: lightness(args?.[0]) } }
  if (fn === OPS.setStrokeRGBColor) return { ...s, stroke: { ...s.stroke, light: lightness(args?.[0]) } }
  if (fn === OPS.setFillTransparent) return { ...s, fill: { ...s.fill, alpha: 0 } }
  if (fn === OPS.setStrokeTransparent) return { ...s, stroke: { ...s.stroke, alpha: 0 } }
  if (fn === OPS.setGState) return withAlpha(s, args?.[0])
  return null
}

/** Every shape painted in dark ink on the page, through `frame`. */
function paintedShapes(list: OpList, frame: Matrix): Bounds[] {
  const stack: State[] = []
  let s: State = { m: frame, fill: SOLID_BLACK, stroke: SOLID_BLACK }
  const out: Bounds[] = []
  list.fnArray.forEach((fn, i) => {
    const args = list.argsArray[i] as unknown[] | null
    if (fn === OPS.save) stack.push(s)
    else if (fn === OPS.restore) s = stack.pop() ?? s
    else if (fn === OPS.paintFormXObjectBegin) {
      stack.push(s)
      if (Array.isArray(args?.[0])) s = { ...s, m: times(args[0] as Matrix, s.m) }
    } else if (fn === OPS.paintFormXObjectEnd) s = stack.pop() ?? s
    else if (fn === OPS.constructPath && inked(args?.[0] as number, s)) {
      const data = (args?.[1] as ArrayLike<number>[] | undefined)?.[0]
      if (data) out.push(...shapes(data, s.m))
    } else s = step(fn, args, s) ?? s
  })
  return out
}

/**
 * Bars on one line that touch end to end become one; top to bottom, left to right.
 * Joined before the border test, so a piece of a table border that only touches
 * the rest of the border end to end is a border too.
 */
function join(bars: Bounds[]): Bounds[] {
  const out: Bounds[] = []
  for (const b of [...bars].sort((p, q) => q.y2 - p.y2 || p.x1 - q.x1)) {
    const prev = out[out.length - 1]
    if (prev && Math.abs(prev.y2 - b.y2) < 1 && b.x1 <= prev.x2 + 2) {
      out[out.length - 1] = { x1: prev.x1, x2: Math.max(prev.x2, b.x2), y1: Math.min(prev.y1, b.y1), y2: prev.y2 }
    } else out.push(b)
  }
  return out
}

/** An up-and-down line: a table wall or a checkbox side, at x from y1 to y2 (y goes up). */
export interface Wall { x: number; y1: number; y2: number }

/**
 * Thin lines across that could be blanks to write on, in reading order, and the
 * up-and-down lines that split the page into cells.
 * `frame` turns PDF units into the units wanted (see matrix.ts shownFrame).
 */
export function findLines(list: OpList, frame: Matrix = IDENTITY): { rules: Rule[]; walls: Wall[] } {
  const all = paintedShapes(list, frame)
  const across = join(all.filter(b => b.y2 - b.y1 <= THIN && b.x2 - b.x1 >= MIN_LONG))
  const down = all.filter(b => b.x2 - b.x1 <= THIN && b.y2 - b.y1 >= MIN_TALL)
  const meets = (a: Bounds, d: Bounds) =>
    d.x2 >= a.x1 - TOUCH && d.x1 <= a.x2 + TOUCH && a.y2 >= d.y1 - TOUCH && a.y1 <= d.y2 + TOUCH
  return {
    rules: across.filter(a => !down.some(d => meets(a, d))).map(b => ({ x1: b.x1, x2: b.x2, y: b.y2 })),
    walls: down.map(d => ({ x: (d.x1 + d.x2) / 2, y1: d.y1, y2: d.y2 })),
  }
}
