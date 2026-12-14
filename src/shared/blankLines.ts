// Blank lines on pages with no real form boxes (Word-made court papers):
// typed underscores and drawn lines become text boxes she can type in.
// A blank's name carries its page and box, so building the PDF can draw
// her words on it without reading the page again.
import { blankLabel, captionsUnder, lineLabel, signingWords, type Spot } from './blankLabels'
import { blankSections } from './blankSections'
import { signSpaces } from './signSpaces'
import type { Piece } from './blankText'
import type { Rule, Wall } from './blankRules'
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
  /** Up-and-down lines (table walls); a label never reaches across one. */
  walls?: Wall[]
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

export function blankName(source: number, n: number, box: Box): string {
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

/** An arrow printed at a line's start points at it ("► ______"); it is no word the line underlines. */
const ARROW = /^[\s►▶➤→]+$/

/** Words or underscores written on top of a drawn line: it underlines them. */
export function underlines(r: Rule, w: Piece): boolean {
  if (ARROW.test(w.str)) return false
  const rise = w.y - r.y
  return rise >= -1 && rise <= 0.35 * w.size + 1 && overlap(r.x1, r.x2, w.x1, w.x2) > 0.5 * Math.min(r.x2 - r.x1, w.x2 - w.x1)
}

/** Font size of the words on a drawn line's own line, nearest first. */
function sizeNear(r: Rule, words: Piece[]): number {
  const gap = (w: Piece) => Math.max(0, w.x1 - r.x2, r.x1 - w.x2)
  const near = words.filter(w => Math.abs(w.y - r.y) <= 6).sort((a, b) => gap(a) - gap(b))[0]
  return Math.min(14, Math.max(8, near?.size ?? DEFAULT_SIZE))
}

/** Room left between the boxes of a line split under two captions. */
const SPLIT_PAD = 2

/**
 * A line with two or more captions under it ("Email Address      Telephone Number")
 * is one blank per caption. Captions set at the line's start mark where each blank
 * starts; captions set anywhere else (centred) split it halfway between them.
 */
function splitByCaptions(s: Spot, blanks: Spot[], words: Piece[]): Spot[] {
  const groups = captionsUnder(s, blanks, words)
  if (groups.length < 2) return [s]
  const spans = groups.map(g => [Math.min(...g.map(w => w.x1)), Math.max(...g.map(w => w.x2))])
  const leftSet = spans[0][0] - s.x1 <= 2 * s.size
  const cuts = spans.slice(1).map(([x1], i) => (leftSet ? x1 : (spans[i][1] + x1) / 2))
  const edges = [s.x1, ...cuts, s.x2]
  return groups.map((_, i) => ({
    ...s,
    x1: i === 0 ? s.x1 : edges[i] + SPLIT_PAD / 2,
    x2: i === groups.length - 1 ? s.x2 : edges[i + 1] - SPLIT_PAD / 2,
  }))
}

/** Nothing is printed this close to the page's edge (PDF units, a quarter inch). */
const EDGE = 18

const atEdge = (s: Spot, width: number, height: number) =>
  s.x1 < EDGE || s.x2 > width - EDGE || s.line < EDGE || s.y > height - EDGE

/** Share of the page height at its top and at its bottom that holds the page header and footer. */
const BAND = 0.12

/**
 * A drawn line across the whole text column is a divider, not a blank, when words
 * set apart sit under it ("FL-300 [Rev.]     REQUEST FOR ORDER     Page 1 of 4"),
 * or when it sits alone in the page header or footer band.
 */
function isDivider(s: Spot, blanks: Spot[], words: Piece[], height: number): boolean {
  if (words.length === 0) return false
  const left = Math.min(...words.map(w => w.x1))
  const right = Math.max(...words.map(w => w.x2))
  if (s.x1 > left + s.size || s.x2 < right - s.size) return false
  const alone = !words.some(w => Math.abs(w.y - s.y) <= s.size)
  const inBand = s.line < BAND * height || s.line > (1 - BAND) * height
  return (alone && inBand) || captionsUnder(s, blanks, words).length >= 2
}

/** Words printed just over a line, inside the room her writing needs: the line is no blank. */
function crowded(s: Spot, words: Piece[]): boolean {
  return words.some(w => {
    const rise = w.y - s.line
    return rise > 0.35 * w.size + 1 && rise < RISE + w.size && overlap(w.x1, w.x2, s.x1, s.x2) > 0.5 * (w.x2 - w.x1)
  })
}

/**
 * Lines closer together than a line of writing (a box's top and bottom edge, a
 * doubled rule) are one blank: the lowest, where the writing sits.
 */
function onePerLine(spots: Spot[]): Spot[] {
  const kept: Spot[] = []
  for (const s of [...spots].sort((a, b) => a.line - b.line)) {
    const twin = kept.some(k => s.line - k.line < 0.6 * s.size
      && overlap(s.x1, s.x2, k.x1, k.x2) > 0.5 * Math.min(s.x2 - s.x1, k.x2 - k.x1))
    if (!twin) kept.push(s)
  }
  return kept
}

function spotsOf(scan: PageScan): Spot[] {
  const typed = scan.runs.map(r => ({ x1: r.x1, x2: r.x2, y: r.y, line: r.y - UNDERSCORE_DROP * r.size, size: r.size }))
  const drawn = scan.rules
    .filter(r => ![...scan.words, ...scan.runs].some(w => underlines(r, w)))
    .map(r => ({ x1: r.x1, x2: r.x2, y: r.y + RISE, line: r.y, size: r.size ?? sizeNear(r, scan.words) }))
  const all = [...typed, ...drawn].filter(s => !atEdge(s, scan.width, scan.height) && !crowded(s, scan.words))
  const kept = onePerLine(all.filter(s => !(drawn.includes(s) && isDivider(s, all, scan.words, scan.height))))
  return kept.flatMap(s => splitByCaptions(s, kept, scan.words))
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

/**
 * The index of the blank just above, lined up with this one (same start, or same end with
 * this one starting further left, under the label): lines stacked for one long answer.
 */
function stackedOn(s: Spot, spots: Spot[], i: number): number {
  for (let j = i - 1; j >= 0; j--) {
    const b = spots[j]
    const aligned = Math.abs(b.x1 - s.x1) <= 2 || (Math.abs(b.x2 - s.x2) <= 2 && s.x1 < b.x1)
    if (aligned && b.line > s.line && b.line - s.line <= 2.5 * s.size) return j
  }
  return -1
}

/** The blank just before this one on its line, with only a dash or slash between ("___-___-___"): one answer in parts. */
function joinedTo(s: Spot, prev: Spot | undefined, words: Piece[]): boolean {
  if (!prev || Math.abs(prev.line - s.line) > s.size / 2 || s.x1 - prev.x2 > 2 * s.size || s.x1 <= prev.x2) return false
  const between = words.filter(w => w.x1 >= prev.x2 - 1 && w.x2 <= s.x1 + 1 && Math.abs(w.y - s.y) <= s.size)
  return between.every(w => /^[\s\-–—/.()]*$/.test(w.str))
}

/**
 * Labels in reading order; an unlabelled line stacked under a labelled one is that answer's next line,
 * and an unlabelled blank joined to the one before it on its line is that answer's next part.
 */
function labels(spots: Spot[], scan: PageScan): (string | undefined)[] {
  const out: { text?: string; line: number; part: number }[] = []
  spots.forEach((s, i) => {
    const own = lineLabel(s, spots, scan.words, scan.walls)
    const above = own ? undefined : out[stackedOn(s, spots, i)]
    const before = own || !joinedTo(s, spots[i - 1], scan.words) ? undefined : out[i - 1]
    if (above?.text) out.push({ text: above.text, line: above.line + 1, part: 1 })
    else if (before?.text && before.line === 1) out.push({ text: before.text, line: 1, part: before.part + 1 })
    else out.push({ text: own ?? blankLabel(s, spots, scan.words, scan.walls), line: 1, part: 1 })
  })
  return out.map(o => (!o.text ? o.text : o.line > 1 ? `${o.text} (line ${o.line})` : o.part > 1 ? `${o.text} (part ${o.part})` : o.text))
}

/** A line to sign on: the words that ask for the signature, its page and its spot. */
export interface SignLine {
  name: string
  label: string
  source: number
  box: Box
}

/** The page's lines in reading order, each with its label and, for a line to sign on, the words that ask for it. */
function readSpots(scan: PageScan) {
  const spots = readingOrder(spotsOf(scan).filter(s => !isCovered(s, scan.covered)))
  const named = labels(spots, scan)
  const signing = spots.map((s, i) => signingWords(s, spots, scan.words, named[i]))
  return { spots, named, signing }
}

/**
 * The page's blank lines as text boxes, in reading order, each with the section it sits in.
 * Lines to sign on are left out (see signLines); the others keep their numbers.
 */
export function blankFields(scan: PageScan): FormField[] {
  const { spots, named, signing } = readSpots(scan)
  const sections = blankSections(spots, scan.words, named, scan.walls)
  return spots.flatMap((s, i) => {
    if (signing[i]) return []
    const box = toBox(s, scan.width, scan.height)
    const label = named[i] ?? `Blank ${i + 1} on page ${scan.source + 1}`
    const field: FormField = { name: blankName(scan.source, i + 1, box), type: 'text', source: scan.source, box, label }
    if (sections[i]) field.section = sections[i]
    return [field]
  })
}

/**
 * The page's lines to sign on, named "sign:p<page>:<n>" with the same numbers as the blanks around them,
 * then any room to sign with no line under it ("sign:p<page>:s<n>").
 */
export function signLines(scan: PageScan): SignLine[] {
  const { spots, signing } = readSpots(scan)
  const box = (s: Spot) => toBox(s, scan.width, scan.height)
  const lines = spots.flatMap((s, i) => {
    const label = signing[i]
    return label ? [{ name: `sign:p${scan.source}:${i + 1}`, label, source: scan.source, box: box(s) }] : []
  })
  const spaces = signSpaces(scan.words, scan.rules, scan.runs, scan.width).filter(s => !isCovered(s, scan.covered))
  return [...lines, ...spaces.map((s, i) => ({ name: `sign:p${scan.source}:s${i + 1}`, label: s.label, source: scan.source, box: box(s) }))]
}
