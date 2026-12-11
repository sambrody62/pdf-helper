// Blank lines drawn as lines, not typed: Word saves "Case No. ____" and
// underlined spaces as thin filled bars. Read from pdf.js's list of drawing
// steps. Lines that meet an up-and-down line are table borders, not blanks.
import { OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { IDENTITY, apply, times, type Matrix } from './matrix'

/** A blank line: from x1 to x2 across, y is its top edge (y goes up). */
export interface Rule { x1: number; x2: number; y: number }

interface OpList { fnArray: number[]; argsArray: unknown[] }
interface Bounds { x1: number; y1: number; x2: number; y2: number }

/** Path step codes inside a pdf.js constructPath (its DrawOPS). */
const MOVE = 0
const STEP_SIZE = [2, 2, 6, 4, 0]
const PAINT = new Set<number>([
  OPS.fill, OPS.eoFill, OPS.stroke, OPS.closeStroke,
  OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke,
])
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

/** Every painted shape on the page, through `frame`. */
function paintedShapes(list: OpList, frame: Matrix): Bounds[] {
  const stack: Matrix[] = []
  let m = frame
  const out: Bounds[] = []
  list.fnArray.forEach((fn, i) => {
    const args = list.argsArray[i] as unknown[] | null
    if (fn === OPS.save) stack.push(m)
    else if (fn === OPS.restore) m = stack.pop() ?? m
    else if (fn === OPS.transform) m = times(args as Matrix, m)
    else if (fn === OPS.paintFormXObjectBegin) {
      stack.push(m)
      if (Array.isArray(args?.[0])) m = times(args[0] as Matrix, m)
    } else if (fn === OPS.paintFormXObjectEnd) m = stack.pop() ?? m
    else if (fn === OPS.constructPath && PAINT.has(args?.[0] as number)) {
      const data = (args?.[1] as ArrayLike<number>[] | undefined)?.[0]
      if (data) out.push(...shapes(data, m))
    }
  })
  return out
}

/** Bars on one line that touch end to end become one; top to bottom, left to right. */
function join(rules: Rule[]): Rule[] {
  const out: Rule[] = []
  for (const r of [...rules].sort((a, b) => b.y - a.y || a.x1 - b.x1)) {
    const prev = out[out.length - 1]
    if (prev && Math.abs(prev.y - r.y) < 1 && r.x1 <= prev.x2 + 2) prev.x2 = Math.max(prev.x2, r.x2)
    else out.push({ ...r })
  }
  return out
}

/**
 * Thin lines across that could be blanks to write on, in reading order.
 * `frame` turns PDF units into the units wanted (see matrix.ts shownFrame).
 */
export function findRules(list: OpList, frame: Matrix = IDENTITY): Rule[] {
  const all = paintedShapes(list, frame)
  const across = all.filter(b => b.y2 - b.y1 <= THIN && b.x2 - b.x1 >= MIN_LONG)
  const down = all.filter(b => b.x2 - b.x1 <= THIN && b.y2 - b.y1 >= MIN_TALL)
  const meets = (a: Bounds, d: Bounds) =>
    d.x2 >= a.x1 - TOUCH && d.x1 <= a.x2 + TOUCH && a.y2 >= d.y1 - TOUCH && a.y1 <= d.y2 + TOUCH
  const free = across.filter(a => !down.some(d => meets(a, d)))
  return join(free.map(b => ({ x1: b.x1, x2: b.x2, y: b.y2 })))
}
