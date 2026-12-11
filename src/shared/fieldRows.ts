// Boxes in a table: the row's words at the left ("5a. Salary or wages") and the
// column's heading above ("Last month").
import { clean, meaningful, sameWords } from './labelText'
import { isTick, passageLead, sameRow, type Scene } from './labelFinders'
import { bounds, inRow, rightEdge, type Bit } from './textLines'

export interface TableCell { row?: string; column: string }

/**
 * Another box of about the same width sits right above or below this one, lined up
 * with it and with no words between them: two cells of one column.
 */
function stacked(rect: number[], s: Scene): boolean {
  const [x1, y1, x2, y2] = bounds(rect)
  const w = x2 - x1
  return s.others.some(o => {
    const [ox1, oy1, ox2, oy2] = bounds(o)
    const gap = Math.max(oy1 - y2, y1 - oy2)
    const lined = Math.abs(ox1 - x1) <= 0.25 * w || Math.abs(ox2 - x2) <= 0.25 * w
    const alike = (ox2 - ox1) / w > 0.67 && (ox2 - ox1) / w < 1.5
    if (!lined || !alike || gap < -1 || gap > (y2 - y1) + 4) return false
    const [lo, hi] = oy1 >= y2 ? [y2, oy1] : [oy2, y1]
    return !s.texts.some(t => t.x < x2 && rightEdge(t) > x1 && t.y + 0.3 * t.h > lo && t.y + 0.3 * t.h < hi && meaningful(t.str))
  })
}

/** The words of one heading line inside the column, left to right. */
const lineIn = (bits: Bit[], y: number) => bits.filter(b => Math.abs(b.y - y) <= 0.3 * b.h).sort((a, b) => a.x - b.x)

/**
 * The column heading: the first words above the box that overlap its width, if they fit
 * inside it and are not the words beside another box. Stacked lines join ("Average" / "monthly").
 */
export function columnHeading(rect: number[], s: Scene): { text: string; y: number } | undefined {
  const [x1, , x2, y2] = bounds(rect)
  const fits = (b: Bit) => b.x >= x1 - 10 && rightEdge(b) <= x2 + 10
  const above = s.texts
    .filter(b => {
      const overlap = Math.min(x2, rightEdge(b)) - Math.max(x1, b.x)
      return b.y > y2 - 1 && (overlap >= 0.3 * (x2 - x1) || (overlap > 0 && fits(b)))
    })
    .sort((a, b) => a.y - b.y)
  const first = above.find(b => meaningful(clean(b.str)))
  if (!first || !fits(first) || s.others.some(o => inRow(o, first))) return undefined
  // Marks like "(a)" and ")" belong to the heading's lines too.
  const inside = above.filter(b => fits(b) && b.y >= first.y - 0.3 * b.h)
  const parts = [lineIn(inside, first.y)]
  for (const b of inside) {
    const top = parts[0][0]
    if (b.y <= top.y + 0.3 * b.h) continue
    if (b.y - top.y > 1.5 * top.h) break
    parts.unshift(lineIn(inside, b.y))
  }
  return { text: clean(parts.flat().map(b => b.str).join(' ')), y: first.y }
}

const ITEM = /^\(?([a-z])\s?[.)](\s+|$)/i

/** "a. Salary" under "5. Income" → "5a. Salary" */
function withItemNumber(words: string, first: Bit, s: Scene): string {
  const letter = words.match(ITEM)
  if (!letter) return words
  const lead = s.lines
    .filter(l => l.y > first.y && l.x1 < first.x - 2)
    .sort((a, b) => a.y - b.y)[0]
  const num = lead?.bits[0].str.match(/^(\d{1,2})\.?(\s|$)/)?.[1]
  return num ? `${num}${letter[1]}. ${words.slice(letter[0].length)}`.trim() : words
}

/** Words after the last checkbox go on past its own words: "[ ] personal  (estimate fair market value …)". */
function goesOn(after: Bit[]): boolean {
  const rest = after.filter((b, i) => i > 0 && b.x - rightEdge(after[i - 1]) > 1.2 * b.h)
  return rest.length > 0 && meaningful(clean(after.slice(after.indexOf(rest[0])).map(b => b.str).join(' ')))
}

/**
 * The row's words from its start, up to the first box or wide gap. Checkboxes in the
 * text are passed over when words go on after the last one's own words.
 */
function rowStart(bits: Bit[], row: number[][]): Bit[] {
  const taken: Bit[] = []
  let cut = -1
  let lastTick = -1
  for (const b of bits) {
    const prev = taken[taken.length - 1]
    const between = prev ? row.filter(o => bounds(o)[0] > prev.x && bounds(o)[0] < b.x) : []
    const ticks = between.length > 0 && between.every(isTick)
    if (prev && ((between.length > 0 && !ticks) || (!ticks && b.x - rightEdge(prev) > 1.5 * b.h))) break
    if (ticks) {
      if (cut < 0) cut = taken.length
      lastTick = taken.length
    }
    taken.push(b)
  }
  return cut >= 0 && !goesOn(taken.slice(lastTick)) ? taken.slice(0, cut) : taken
}

/**
 * The words at the start of the box's row, up to the first box or wide gap. In a table
 * (`inTable`) other cells may sit between them and the box, and a bare "b." names the row.
 */
export function rowCaption(rect: number[], s: Scene, inTable = false): string | undefined {
  const [x1] = bounds(rect)
  const row = s.others.filter(o => sameRow(o, rect))
  const walls = row.map(o => bounds(o)[0])
  const taken = rowStart(s.texts.filter(t => inRow(rect, t) && t.x < x1).sort((a, b) => a.x - b.x), row)
  if (taken.length === 0) return undefined
  const end = rightEdge(taken[taken.length - 1])
  if (walls.some(w => w < taken[0].x || (!inTable && w > end && w < x1))) return undefined
  // A caption that wraps onto the box's row starts on the lines above ("b. Extraordinary … (not" / "insured loss)").
  const lead = passageLead(taken[0], rect, s)
  const words = clean([...lead, ...taken.map(b => b.str)].join(' '))
  const first = taken[0]
  const start = s.lines
    .filter(l => l.y > first.y && l.y - first.y <= 1.7 * lead.length * first.h && l.bits[0].x < first.x - 2 && ITEM.test(`${l.str} `))
    .sort((a, b) => a.y - b.y)[0]
  const numbered = withItemNumber(words, start?.bits[0] ?? first, s)
  // In a table a row may be named by a number or date alone ("b.", "1 4/15/2026").
  return meaningful(numbered) || (inTable && /\w/.test(numbered) && numbered.length <= 30) ? numbered : undefined
}

/**
 * The box's table row and column: it sits in a column of boxes under a heading, or its
 * maker's tooltip names a column heading well above it (a one-row table, not its own caption).
 */
export function tableCell(rect: number[], s: Scene, tip?: string): TableCell | undefined {
  const heading = columnHeading(rect, s)
  if (!heading) return undefined
  const [, y1, , y2] = bounds(rect)
  const oneRow = !!tip && sameWords(tip, heading.text) && heading.y - y2 > 2 * (y2 - y1)
  if (!stacked(rect, s) && !oneRow) return undefined
  const row = rowCaption(rect, s, true)
  return row ? { row, column: heading.text } : { column: heading.text }
}
