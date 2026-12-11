// Section headings ("PREVIOUS LANDLORD", "Employers Only", "Step 1: Enter Personal
// Information") and which one each box sits under.
import { clean } from './labelText'
import { bounds, inRow, inside, sized, toLines, type Bit, type Line, type TextBit } from './textLines'

export interface Heading { text: string; x1: number; top: number }

interface Block extends Heading { x2: number; y: number; h: number; count: number; first: Line; strong: boolean }

const SMALL = /^(a|an|and|as|at|by|for|from|if|in|of|on|or|the|to|with|#\d*|\d+)$/i
const BULLET = /^[•▪●■]/
/** Ends on a word that leads into more ("Exempt from"): the next short line may finish it. */
const LEADS_ON = /\s(a|an|and|as|at|by|for|from|if|in|of|on|or|the|to|with)$/i
/** Ends on a word no title ends on ("Give Form to the"): the start of a sentence. */
const DANGLING = /\s(a|an|and|or|the)$/i
const SENTENCE = /\.[)"”’]*(\s|$)/

/** The most common font size on the page, counted by letters. */
function bodySize(texts: Bit[]): number {
  const count = new Map<number, number>()
  for (const t of texts) {
    const size = Math.round(t.h * 2) / 2
    count.set(size, (count.get(size) ?? 0) + t.str.length)
  }
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0
}

function capitals(s: string): boolean {
  const letters = s.replace(/[^\p{L}]/gu, '')
  return letters.length >= 6 && letters.replace(/\p{Lu}/gu, '').length <= 0.2 * letters.length
}

const titleCase = (words: string[]) =>
  words.length >= 2 && words.length <= 6 && words.some(w => /\p{L}{4}/u.test(w)) &&
  words.every(w => SMALL.test(w) || /^[\p{Lu}\d(]/u.test(w)) && !/[.,;:]$/.test(words[words.length - 1])

/** A bulleted line with no other bulleted line near it: a lead-in, not an item in a list. */
function loneBullet(l: Line, lines: Line[]): boolean {
  const bulleted = (o: Line) => BULLET.test(o.bits[0].str)
  return bulleted(l) && !lines.some(o => o !== l && bulleted(o) && Math.abs(o.x1 - l.x1) <= 3 && Math.abs(o.y - l.y) <= 3 * l.h)
}

/**
 * How a line looks like a heading: 'strong' when bigger than the page's words, in capitals
 * or a lone bulleted line; 'weak' when only a short title. Never a sentence or an address.
 */
function headingKind(l: Line, lines: Line[], body: number): 'strong' | 'weak' | undefined {
  const text = clean(l.str)
  const words = text.split(' ')
  const sentence = SENTENCE.test(text) || /\d{3,}/.test(text)
  if (!/\p{L}{3,}/u.test(text) || words.length > 14 || sentence || l.h < body * 0.95) return undefined
  if (l.h >= body * 1.04 || loneBullet(l, lines) || capitals(text)) return 'strong'
  return titleCase(words) ? 'weak' : undefined
}

/** The line shares a row with a box, or sits right over one as its caption or column heading (nothing between them). */
function labelsBox(l: Line, rects: number[][], texts: Bit[]): boolean {
  return rects.some(r => {
    const [x1, , x2, y2] = bounds(r)
    const near = l.y >= y2 - 0.5 * l.h && l.y - y2 <= 2.2 * l.h
    const lined = (l.x1 >= x1 - 6 && l.x1 <= x1 + Math.min(0.6 * (x2 - x1), 80)) || (l.x1 >= x1 - 10 && l.x2 <= x2 + 10)
    const between = texts.some(t => t.y < l.y - 0.3 * t.h && t.y > y2 - 0.5 * t.h && t.x < x2 && t.x + t.w > x1)
    return inRow(r, l) || (near && lined && !between)
  })
}

/** Where a line's words start, after a bullet in front of them. */
const wordsStart = (l: Line) => (BULLET.test(l.bits[0].str) && l.bits.length > 1 ? l.bits[1].x : l.x1)

/** The line starts at the block's left edge, or is centred under it (a centred title that wraps). */
const lined = (b: Block, l: Line) => Math.abs(b.x1 - l.x1) <= 3 || Math.abs(b.x1 + b.x2 - l.x1 - l.x2) <= 6

/** A few more words, not a sentence, that finish a heading ending on "from" ("Exempt from" / "withholding"). */
const finishes = (b: Block | undefined, l: Line) =>
  !!b && LEADS_ON.test(b.text) && clean(l.str).split(' ').length <= 4 && !SENTENCE.test(clean(l.str))

/** Heading lines stacked at one left edge, or centred, in one size join up ("Step 1:" / "Enter" / "Personal"). */
function blocks(lines: Line[], body: number): Block[] {
  const out: Block[] = []
  for (const l of lines) {
    const kind = headingKind(l, lines, body)
    const prev = out.find(b => lined(b, l) && b.y - l.y <= 1.8 * l.h && Math.abs(b.h - l.h) < 0.3)
    if (!kind && !finishes(prev, l)) continue
    if (prev) {
      Object.assign(prev, { text: `${prev.text} ${clean(l.str)}`, x1: Math.min(prev.x1, l.x1), x2: Math.max(prev.x2, l.x2), y: l.y, count: prev.count + 1 })
    } else out.push({ text: clean(l.str), x1: wordsStart(l), x2: l.x2, top: l.y + l.h, y: l.y, h: l.h, count: 1, first: l, strong: kind === 'strong' })
  }
  return out
}

/**
 * Section headings on one page. A line that is a box's caption or shares its row is
 * that box's label, not a heading; a stacked margin heading in big or capital letters is kept.
 */
export function pageHeadings(texts: TextBit[], rects: number[][]): Heading[] {
  const seen = sized(texts).filter(t => !rects.some(r => inside(r, t)))
  return blocks(toLines(seen), bodySize(seen))
    .filter(b => !DANGLING.test(b.text))
    .filter(b => (b.count > 1 && b.strong) || !labelsBox(b.first, rects, seen))
    .map(({ text, x1, top }) => ({ text, x1, top }))
}

/** The nearest heading that starts above the box and not wholly to its right. */
export function sectionOf(rect: number[], headings: Heading[]): string | undefined {
  const [, , x2, y2] = bounds(rect)
  return headings
    .filter(h => h.top >= y2 - 1 && h.x1 <= x2)
    .sort((a, b) => a.top - b.top)[0]?.text
}
