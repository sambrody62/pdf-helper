// Plain words for form boxes, found from the page text around each box.
// Used by the fill boxes (screen-reader names) and by the AI (what each box asks).
import { rowCaption, tableCell } from './fieldRows'
import {
  afterCheckbox, besideLeft, captionAbove, captionBelow, leadersBefore, partOf, rowWords, sameRow, sceneFor, type Scene,
} from './labelFinders'
import { clean, firstSentence, meaningful, readableName, readTip, sameWords } from './labelText'
import { bounds, midY, rightEdge, type Bit, type TextBit } from './textLines'

export { textBits, type TextBit } from './textLines'

/** The parts of a pdf.js widget used to name it. */
export interface Named { alternativeText?: string; fieldName?: string; rect?: number[] }

/** A box's label, and for a box in a table the words at the start of its row. */
export interface BoxInfo { label?: string; row?: string }

const RIGHT_REACH = 40
const NEAR_LINE = 8

/** Checkbox words usually come just after the box: "[ ] Yes  [ ] No". The whole phrase, up to the next box. */
export function rightLabel(rect: number[], texts: TextBit[], rects: number[][] = []): string | undefined {
  const [, y1, x2, y2] = bounds(rect)
  const mid = (y1 + y2) / 2
  const s = sceneFor(rect, texts, rects)
  const off = (t: Bit) => Math.round(Math.abs(midY(t) - mid) / 2)
  const first = s.texts
    .filter(t => meaningful(t.str) && Math.abs(midY(t) - mid) <= NEAR_LINE + (y2 - y1) / 2)
    .filter(t => t.x >= x2 - 2 && t.x - x2 <= RIGHT_REACH)
    .sort((a, b) => off(a) - off(b) || a.x - b.x)[0]
  if (!first) return undefined
  const wall = Math.min(...s.others.filter(o => sameRow(o, rect) && bounds(o)[0] > first.x).map(o => bounds(o)[0]))
  const words = [first]
  for (const t of s.texts.filter(t => Math.abs(t.y - first.y) < 0.3 * t.h && t.x > first.x).sort((a, b) => a.x - b.x)) {
    // A lone bar ("|", or "I" drawn as one) divides one choice from the next.
    if (t.x >= wall || t.x - rightEdge(words[words.length - 1]) > 1.2 * t.h || /^[|I]$/.test(t.str)) break
    words.push(t)
  }
  return clean(words.map(t => t.str).join(' ')) || undefined
}

/**
 * The surest words: in its cell corner, after the checkbox it follows, or on its own line.
 * A checkbox's left words come without the passage above.
 */
function sameLine(rect: number[], s: Scene, checkbox: boolean): string | undefined {
  if (checkbox) return captionAbove(rect, s, true) ?? besideLeft(rect, s, true)
  return captionAbove(rect, s, true) ?? afterCheckbox(rect, s) ?? besideLeft(rect, s) ?? rowWords(rect, s)
}

/**
 * A box's own words by where they sit: in its cell's corner, beside it, over it; else its
 * readable inside name; else under it, as part of a split box, or its row's first words.
 */
function placedLabel(rect: number[], s: Scene, texts: TextBit[], rects: number[][], checkbox: boolean, name?: string, depth = 0): string | undefined {
  const found = sameLine(rect, s, checkbox) ?? captionAbove(rect, s, false) ?? readableName(name)
  if (found) return found
  const part = depth < 6 ? partOf(rect, s) : undefined
  if (!part) return captionBelow(rect, s) ?? rowCaption(rect, s)
  const below = captionBelow(rect, s)
  if (below) return below
  let n = 2
  let head = part
  for (let p = partOf(head, sceneFor(head, texts, rects)); p && n < 40; p = partOf(p, sceneFor(p, texts, rects))) {
    head = p
    n++
  }
  const base = placedLabel(head, sceneFor(head, texts, rects), texts, rects, false, undefined, depth + 1)
  return base ? `${base} (part ${n})` : undefined
}

const short = (s: string) => s.split(' ').length <= 4

/** The two share a real word (three letters or more). */
function shareWord(a: string, b: string): boolean {
  const words = new Set(a.toLowerCase().match(/\p{L}{3,}/gu) ?? [])
  return (b.toLowerCase().match(/\p{L}{3,}/gu) ?? []).some(w => words.has(w))
}

/** A short tooltip ("name") on a box right after a checkbox gets that checkbox's words: "defendant (name)". */
function withCheckbox(tip: string, rect: number[], s: Scene): string {
  const lead = short(tip) ? afterCheckbox(rect, s) : undefined
  if (!lead) return tip
  return shareWord(lead, tip) ? lead : `${lead} – ${tip}`
}

/**
 * What a box asks for. In order: the tooltip its maker wrote; a table's row and column;
 * the words placed around it; its readable inside name. A tooltip that only copies the
 * inside name gives way only to different words on the box's own line (a wrong guess).
 */
export function boxInfo(w: Named, loneCheckbox: boolean, texts: TextBit[], rects: number[][] = [], choices = false): BoxInfo {
  const tip = readTip(w.alternativeText, w.fieldName)
  if (!w.rect) return { label: tip?.words ?? readableName(w.fieldName) }
  const s = sceneFor(w.rect, texts, rects)
  // A checkbox's words are right of it, unless dot leaders run into it from the left ("… check this box . . . [ ]").
  const checkbox = loneCheckbox && !leadersBefore(w.rect, s)
  const ticked = checkbox ? rightLabel(w.rect, texts, rects) : undefined
  if (tip?.auto) {
    // Acrobat numbers the names it guesses for look-alike boxes ("Monthly Gross [1]"); those guesses can be a row off.
    const own = /\[\d+\]$/.test(tip.words) ? ticked ?? sameLine(w.rect, s, checkbox) : undefined
    return { label: own && !shareWord(own, tip.words) ? firstSentence(own) : tip.words }
  }
  // Only boxes people type in form table cells; a checkbox or a group of choices keeps its own words.
  const cell = loneCheckbox || choices ? undefined : tableCell(w.rect, s, tip?.words)
  const row = cell?.row ? { row: cell.row } : {}
  // A tooltip that only names the column ("Last month") gets the row's words in front.
  const columnTip = tip && cell?.row && (short(tip.words) || sameWords(tip.words, cell.column))
  if (tip) {
    const own = loneCheckbox || choices || cell ? tip.words : withCheckbox(tip.words, w.rect, s)
    return { label: columnTip ? `${cell!.row} – ${tip.words}` : own, ...row }
  }
  if (ticked) return { label: firstSentence(ticked) }
  if (cell) return { label: cell.row ? `${cell.row} – ${cell.column}` : cell.column, ...row }
  const words = placedLabel(w.rect, s, texts, rects, checkbox, w.fieldName)
  return { label: words && firstSentence(words) }
}

/** The label alone; see boxInfo. */
export function boxLabel(w: Named, loneCheckbox: boolean, texts: TextBit[], rects: number[][] = []): string | undefined {
  return boxInfo(w, loneCheckbox, texts, rects).label
}

/** One name per button in a group: the words right of it, else its own value. Never two the same. */
export function choiceLabels(buttons: { value: string; rect?: number[]; texts: TextBit[]; rects?: number[][] }[]): string[] {
  const seen = new Set<string>()
  return buttons.map(b => {
    const words = b.rect ? rightLabel(b.rect, b.texts, b.rects) : undefined
    const label = !words ? b.value : seen.has(words) ? `${words} (${b.value})` : words
    seen.add(label)
    return label
  })
}
