// Blank lines on pages with no real form boxes (Word-made court papers):
// typed underscores and drawn lines become text boxes she can type in.
// A blank's name carries its page and box, so building the PDF can draw
// her words on it without reading the page again.
import { blankLabel, type Spot } from './blankLabels'
import type { Piece } from './blankText'
import type { Rule } from './blankRules'
import type { Box, FormField } from './types'

/** What one page holds, in the page as shown with y going up (matrix.ts shownFrame). */
export interface PageScan {
  /** Page index in the ORIGINAL PDF. */
  source: number
  words: Piece[]
  /** Typed underscore lines. */
  runs: Piece[]
  /** Drawn lines. */
  rules: Rule[]
  /** Rectangles of real form boxes and of notes or stamps on the page, [x1, y1, x2, y2]. */
  covered: number[][]
  /** Size of the page as shown. */
  width: number
  height: number
}

/** Box height in font sizes. */
export const TALL = 1.3
/** Where the underscores' ink sits below their baseline, in font sizes. */
const UNDERSCORE_DROP = 0.2
const DEFAULT_SIZE = 10
/** Written words sit this far above a drawn line (PDF units), so letters like g and y clear it. */
const RISE = 2
const PREFIX = 'blank:'
const SCALE = 10000

export const isBlankName = (name: string) => name.startsWith(PREFIX)

function blankName(source: number, n: number, box: Box): string {
  return `${PREFIX}p${source}:${n}@${[box.x, box.y, box.w, box.h].map(v => Math.round(v * SCALE)).join(',')}`
}

/** The page and box a blank's name carries; null for any other name. */
export function parseBlankName(name: string): { source: number; box: Box } | null {
  const m = /^blank:p(\d+):\d+@(\d+),(\d+),(\d+),(\d+)$/.exec(name)
  if (!m) return null
  const [x, y, w, h] = m.slice(2).map(v => Number(v) / SCALE)
  return { source: Number(m[1]), box: { x, y, w, h } }
}

const overlap = (a1: number, a2: number, b1: number, b2: number) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1))

/** Words or underscores written on top of a drawn line: it underlines them. */
function underlines(r: Rule, w: Piece): boolean {
  const rise = w.y - r.y
  return rise >= -1 && rise <= 0.35 * w.size + 1 && overlap(r.x1, r.x2, w.x1, w.x2) > 0.5 * Math.min(r.x2 - r.x1, w.x2 - w.x1)
}

/** Font size of the words on a drawn line's own line, nearest first. */
function sizeNear(r: Rule, words: Piece[]): number {
  const gap = (w: Piece) => Math.max(0, w.x1 - r.x2, r.x1 - w.x2)
  const near = words.filter(w => Math.abs(w.y - r.y) <= 6).sort((a, b) => gap(a) - gap(b))[0]
  return Math.min(14, Math.max(8, near?.size ?? DEFAULT_SIZE))
}

function spotsOf(scan: PageScan): Spot[] {
  const typed = scan.runs.map(r => ({ x1: r.x1, x2: r.x2, y: r.y, line: r.y - UNDERSCORE_DROP * r.size, size: r.size }))
  const drawn = scan.rules
    .filter(r => ![...scan.words, ...scan.runs].some(w => underlines(r, w)))
    .map(r => ({ x1: r.x1, x2: r.x2, y: r.y + RISE, line: r.y, size: sizeNear(r, scan.words) }))
  return [...typed, ...drawn]
}

const rectOf = (s: Spot) => [s.x1, s.y, s.x2, s.y + TALL * s.size]

/** A blank's rectangle → top-left page fractions. */
function toBox(s: Spot, width: number, height: number): Box {
  const [x1, y1, x2, y2] = rectOf(s)
  return { x: x1 / width, y: (height - y2) / height, w: (x2 - x1) / width, h: (y2 - y1) / height }
}

/** True when a real form box, note or stamp covers a good part of the blank. */
function isCovered(s: Spot, covered: number[][]): boolean {
  const [x1, y1, x2, y2] = rectOf(s)
  return covered.some(([a, b, c, d]) => {
    const shared = overlap(x1, x2, Math.min(a, c), Math.max(a, c)) * overlap(y1, y2, Math.min(b, d), Math.max(b, d))
    return shared > 0.25 * (x2 - x1) * (y2 - y1)
  })
}

/** Top to bottom; blanks on one line left to right. */
function readingOrder(spots: Spot[]): Spot[] {
  const lines: Spot[][] = []
  for (const s of [...spots].sort((a, b) => b.y - a.y)) {
    const line = lines[lines.length - 1]
    if (line && Math.abs(line[0].y - s.y) < 3) line.push(s)
    else lines.push([s])
  }
  return lines.flatMap(line => line.sort((a, b) => a.x1 - b.x1))
}

/** The page's blank lines as text boxes, in reading order. */
export function blankFields(scan: PageScan): FormField[] {
  const spots = readingOrder(spotsOf(scan).filter(s => !isCovered(s, scan.covered)))
  return spots.map((s, i) => {
    const box = toBox(s, scan.width, scan.height)
    const label = blankLabel(s, spots, scan.words) ?? `Blank ${i + 1} on page ${scan.source + 1}`
    return { name: blankName(scan.source, i + 1, box), type: 'text', source: scan.source, box, label }
  })
}
