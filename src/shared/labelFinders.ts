// Where a form box's words are on the page: above it, left of it on its row, or under it.
import { clean, meaningful, isLineNo, tidyPassage } from './labelText'
import { bounds, inRow, inside, rightEdge, sized, toLines, type Line, type Bit, type TextBit } from './textLines'

/** A page as one box sees it: the words not printed inside other boxes, and the other boxes. */
export interface Scene { texts: Bit[]; lines: Line[]; others: number[][] }

const same = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]) < 0.01)

export function sceneFor(rect: number[], texts: TextBit[], rects: number[][]): Scene {
  const others = rects.filter(r => !same(r, rect))
  const seen = sized(texts).filter(t => !others.some(o => inside(o, t)))
  return { texts: seen, lines: toLines(seen), others }
}

/** The two boxes share most of their height. */
export function sameRow(a: number[], b: number[]): boolean {
  const [, ay1, , ay2] = bounds(a)
  const [, by1, , by2] = bounds(b)
  return Math.min(ay2, by2) - Math.max(ay1, by1) >= 0.5 * Math.min(ay2 - ay1, by2 - by1)
}

const join = (bits: Bit[]) => bits.map(b => b.str).join(' ')

/** Words on the box's row, left of it, back to the nearest other box: groups split at wide gaps, nearest group first. */
export function leftGroups(rect: number[], s: Scene): { groups: Bit[][]; wall?: number[] } {
  const [x1] = bounds(rect)
  const wall = s.others
    .filter(o => sameRow(o, rect) && bounds(o)[2] <= x1 + 1)
    .sort((a, b) => bounds(b)[2] - bounds(a)[2])[0]
  const stop = wall ? bounds(wall)[2] - 1 : -Infinity
  const bits = s.texts.filter(t => inRow(rect, t) && t.x < x1 - 0.5 && t.x >= stop).sort((a, b) => b.x - a.x)
  const groups: Bit[][] = []
  let edge = x1
  for (const b of bits) {
    const gap = edge - rightEdge(b)
    if (groups.length === 0 || gap > 1.5 * b.h) groups.push([])
    groups[groups.length - 1].unshift(b)
    edge = Math.min(edge, b.x)
  }
  return { groups, wall }
}

/** A small, nearly square box: a checkbox. */
export function isTick(r: number[]): boolean {
  const [x1, y1, x2, y2] = bounds(r)
  return x2 - x1 <= 2.5 * (y2 - y1)
}

/**
 * The checkbox's words when the box comes right after them on its row: "[ ] plaintiff (name): [    ]".
 * Words split by a wide gap are two things ("[ ] Child's number   (including area code): [   ]").
 */
export function afterCheckbox(rect: number[], s: Scene): string | undefined {
  const { groups, wall } = leftGroups(rect, s)
  if (!wall || !isTick(wall) || groups.length !== 1) return undefined
  const near = groups[0]
  const last = near[near.length - 1]
  if (bounds(rect)[0] - rightEdge(last) > 3 * last.h) return undefined
  const words = clean(join(near))
  return meaningful(words) ? words : undefined
}

/**
 * The words right before the box ("Name: [   ]"), when they sit close to it, with the start of their passage.
 * A checkbox's own short word ends the question before it: "Any pets? Yes [ ]" → "Yes".
 */
export function besideLeft(rect: number[], s: Scene, checkbox = false): string | undefined {
  const near = leftGroups(rect, s).groups[0]
  if (!near) return undefined
  const last = near[near.length - 1]
  if (bounds(rect)[0] - rightEdge(last) > 3 * last.h) return undefined
  const words = clean(join(near))
  if (!meaningful(words) || isLineNo(words.split(' ').pop() ?? '')) return undefined
  const tail = words.split(/[?:]\s+/).pop()!
  if (checkbox && tail !== words && tail.split(' ').length <= 3 && meaningful(tail)) return tail
  return tidyPassage(clean([...passageLead(near[0], rect, s), words].join(' ')))
}

/** Dot leaders run up to the box from the left: ". . . . [ ]". */
export function leadersBefore(rect: number[], s: Scene): boolean {
  const near = leftGroups(rect, s).groups[0]
  const last = near?.[near.length - 1]
  return !!last && bounds(rect)[0] - rightEdge(last) <= 1.5 * last.h && /\.\s*\.\s*\.\s*$|^[.\s]+$/.test(join(near))
}

/** True when another box sits between a line of text and the box. */
function boxBetween(l: Line, rect: number[], s: Scene, above: boolean): boolean {
  const [x1, y1, x2, y2] = bounds(rect)
  return s.others.some(o => {
    const [ox1, oy1, ox2, oy2] = bounds(o)
    const overlaps = ox1 < x2 && ox2 > x1
    return overlaps && (above ? oy1 >= y2 - 1 && oy2 <= l.y + 1 : oy2 <= y1 + 1 && oy1 >= l.y + l.h - 1)
  })
}

/**
 * The words sit just left of some other box, or just right of it as a checkbox's words:
 * that box's label, not this one's. `wideOnly`: count only words just left of a text box
 * (a cell's caption may run up to a small checkbox, as in "Address  [ ] Same as above").
 */
export function labelsOther(l: Line, s: Scene, wideOnly = false): boolean {
  return s.others.some(o => {
    const [ox1, oy1, ox2, oy2] = bounds(o)
    const before = ox1 >= l.x2 - 2 && ox1 - l.x2 <= 3 * l.h && (!wideOnly || ox2 - ox1 > 2.5 * (oy2 - oy1))
    const after = ox2 - ox1 <= 2.5 * (oy2 - oy1) && l.x1 >= ox2 - 2 && l.x1 - ox2 <= 1.5 * l.h
    return inRow(o, l) && (before || after)
  })
}

/** Words on one baseline from `b` rightwards while they touch, stopping at `xMax` (the next cell's caption starts there). */
function phraseFrom(b: Bit, s: Scene, xMax: number): Line {
  const bits = [b]
  const after = s.texts.filter(t => Math.abs(t.y - b.y) <= 0.3 * t.h && t.x > b.x).sort((p, q) => p.x - q.x)
  for (const t of after) {
    if (t.x >= xMax || t.x - rightEdge(bits[bits.length - 1]) > 1.2 * t.h) break
    bits.push(t)
  }
  return { str: clean(join(bits)), x1: b.x, x2: rightEdge(bits[bits.length - 1]), y: b.y, h: b.h, bits }
}

/** Words stacked right above a caption at the same left edge and size: a caption on two or three lines. */
function stackUp(p: Line, s: Scene, x2: number): string {
  const parts = [p.str]
  let cur = p
  for (let i = 0; i < 2; i++) {
    const b = s.texts
      .filter(u => u.y > cur.y && u.y - cur.y <= 1.25 * cur.h && Math.abs(u.x - cur.x1) <= 3 && Math.abs(u.h - cur.h) < 0.3)
      .sort((a, q) => a.y - q.y)[0]
    const up = b && phraseFrom(b, s, x2)
    if (!up || labelsOther(up, s) || !meaningful(up.str)) break
    parts.unshift(up.str)
    cur = up
  }
  return parts.join(' ')
}

/**
 * The caption printed over the box, starting near its left edge.
 * `tight`: right on top of the box and lined up with it, as in a table cell's corner.
 */
export function captionAbove(rect: number[], s: Scene, tight: boolean): string | undefined {
  const [x1, , x2, y2] = bounds(rect)
  const reach = tight ? 10 : Math.min(0.6 * (x2 - x1), 80)
  const starts = s.texts
    .filter(b => b.y >= y2 - 0.5 * b.h && b.y - y2 <= (tight ? 0.8 : 2.2) * b.h)
    .filter(b => b.x >= x1 - (tight ? 6 : 20) && b.x <= x1 + reach)
    // Words that start over the box to the left on this row are that box's caption.
    .filter(b => !s.others.some(o => sameRow(o, rect) && bounds(o)[2] <= x1 + 1 && bounds(o)[0] <= b.x + 6 && bounds(o)[2] > b.x))
    .sort((a, b) => a.y - b.y || a.x - b.x)
  for (const b of starts) {
    const p = phraseFrom(b, s, x2)
    if (meaningful(p.str) && !labelsOther(p, s, tight) && !boxBetween(p, rect, s, true)) return stackUp(p, s, x2)
  }
  return undefined
}

/** The caption printed under the box, as under a signature line. */
export function captionBelow(rect: number[], s: Scene): string | undefined {
  const [x1, y1, x2] = bounds(rect)
  const starts = s.texts
    .filter(b => b.y + b.h <= y1 + 2 && y1 - (b.y + b.h) <= 1.5 * b.h)
    .filter(b => b.x >= x1 - 6 && b.x <= x1 + Math.min(0.6 * (x2 - x1), 120))
    .sort((a, b) => b.y - a.y || a.x - b.x)
  // Words sitting right on top of another box are that box's caption ("MODEL OR SERIES" over the next row).
  const capsOther = (p: Line) => s.others.some(o => {
    const [ox1, , , oy2] = bounds(o)
    return p.y >= oy2 - 0.5 * p.h && p.y - oy2 <= p.h && p.x1 >= ox1 - 6 && p.x1 <= ox1 + 10
  })
  for (const b of starts) {
    const p = phraseFrom(b, s, x2)
    if (meaningful(p.str) && !labelsOther(p, s) && !capsOther(p) && !boxBetween(p, rect, s, false)) return p.str
  }
  return undefined
}

/** The earlier lines of a passage that ends on the box's row, top first, up to its start or item number. */
export function passageLead(first: Bit, rect: number[], s: Scene): string[] {
  const out: string[] = []
  const afterBox = s.others.some(o => inRow(o, first) && bounds(o)[2] <= first.x + 1 && first.x - bounds(o)[2] <= 1.5 * first.h)
  if (isLineNo(first.str) || afterBox) return out
  const [x1, , x2] = bounds(rect)
  let y = first.y
  const covers = (b: Bit) => b.x <= first.x + 2.5 && b.x >= first.x - 2.5 * first.h && rightEdge(b) > first.x + 2
  // A line above that runs into a box of its own (between the passage's left edge and this box) ends the passage.
  const boxOn = (l: Line) => s.others.some(o => {
    const [ox1, , ox2] = bounds(o)
    const end = Math.max(...s.texts.filter(b => Math.abs(b.y - l.y) <= 0.3 * l.h && b.x < ox1).map(rightEdge))
    return inRow(o, l) && ox1 < x2 && ox2 > first.x - 30 && ox1 - end <= 3 * l.h
  })
  let opening = first.str
  for (let i = 0; i < 4; i++) {
    const up = s.lines
      .filter(l => l.y > y && l.y - y <= 1.6 * first.h && Math.abs(l.h - first.h) < 1 && l.bits.some(covers))
      .sort((a, b) => a.y - b.y)[0]
    // A capital opens a new item unless the line above is running text: "Personal Reference #1" / "Name: [  ]".
    if (!up || boxOn(up) || (/^\p{Lu}/u.test(opening) && up.str.split(' ').length < 6)) break
    const start = up.bits.find(covers)!
    const mark = up.bits.find(b => b.x < first.x - 1 && rightEdge(b) <= first.x + 1 && isLineNo(b.str))
    out.unshift(join(up.bits.filter(b => b.x >= (mark ?? start).x && b.x < x1)))
    if (mark || start.x < first.x - 2.5 || isLineNo(start.str.split(' ')[0])) break
    y = up.y
    opening = start.str
  }
  return out
}

/** The whole row's words left of the box, with the start of their passage: "3(a) Multiply the number of …". */
export function rowWords(rect: number[], s: Scene): string | undefined {
  const { groups } = leftGroups(rect, s)
  for (let n = 1; n <= groups.length; n++) {
    const bits = groups.slice(0, n).reverse().flat()
    const words = tidyPassage(clean([...passageLead(bits[0], rect, s), join(bits)].join(' ')))
    if (meaningful(words)) return words
  }
  return undefined
}

/** The box just left of this one when only marks sit between them: a part of a split box (phone, date). */
export function partOf(rect: number[], s: Scene): number[] | undefined {
  const { groups, wall } = leftGroups(rect, s)
  if (!wall || groups.some(g => meaningful(clean(join(g))))) return undefined
  const gap = bounds(rect)[0] - bounds(wall)[2]
  // Marks between explain a wider gap ("[  ] / [  ] / 20 [  ]"); dot leaders join boxes however far apart.
  const marks = groups.flat().map(b => b.str).join('')
  const leaders = /\.\s*\.\s*\./.test(marks)
  return leaders || gap <= Math.max(12, bounds(rect)[3] - bounds(rect)[1]) || (marks && gap <= 40) ? wall : undefined
}
