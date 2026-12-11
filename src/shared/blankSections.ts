// Which part of a flat form a blank sits in: the short caption just above its block
// of blanks ("Party requesting mediation:" over Name / Address / City), so two blocks
// that ask the same things (two parties' addresses) can be told apart.
import { asksToSign, phrase, type Spot } from './blankLabels'
import type { Wall } from './blankRules'
import type { Piece } from './blankText'

/** Rows of one block sit at most this far apart, in font sizes. */
const ROW_GAP = 2.5
/** How far left of its blanks a block reaches (their labels), in font sizes. */
const LEFT_REACH = 8
/** A caption is a short title, not the end of a passage. */
const MAX_WORDS = 8
const MAX_ROWS = 60

interface Row { y: number; x1: number; x2: number; words: Piece[] }

const onRow = (y: number, r: { y: number }, size: number) => Math.abs(y - r.y) <= 0.4 * size
const wallAt = (w: Wall, y: number, size: number) => w.y1 <= y + size && w.y2 >= y

/** The page's words joined into lines: pieces on one baseline that touch, never across a wall. */
function wordLines(words: Piece[], walls: Wall[]): Row[] {
  const rows: Row[] = []
  for (const w of [...words].sort((a, b) => a.x1 - b.x1)) {
    const row = rows.find(r => onRow(w.y, r, w.size) && w.x1 - r.x2 <= 4 * w.size
      && !walls.some(x => x.x > r.x2 - 1 && x.x < w.x1 + 1 && wallAt(x, w.y, w.size)))
    if (row) {
      row.words.push(w)
      row.x2 = Math.max(row.x2, w.x2)
    } else rows.push({ y: w.y, x1: w.x1, x2: w.x2, words: [w] })
  }
  return rows
}

/**
 * A short title with a real word in it; undefined for a sentence, a bare "and", a choice's
 * words ("does exist.") or the caption of a signature line.
 */
function asCaption(words: Piece[]): string | undefined {
  const text = phrase(words)
  if (!text || !/^[\p{Lu}\d(]/u.test(text) || /\p{Ll}{3}\.$/u.test(text) || asksToSign(text)) return undefined
  return /\p{L}{4,}/u.test(text) && text.split(' ').length <= MAX_WORDS ? text : undefined
}

/** A line of the block itself: it holds a blank, or is the caption printed under one. */
function inBlock(l: Row, spots: Spot[], size: number): boolean {
  return spots.some(o => onRow(o.y, l, size) || (o.line > l.y && o.line - l.y <= 1.5 * size && o.x1 < l.x2 && o.x2 > l.x1))
}

/** Walk up through the block's rows to the first line of words that is not part of it, starting at its left. */
function captionOver(s: Spot, spots: Spot[], lines: Row[], walls: Wall[]): string | undefined {
  let [left, right, y] = [s.x1, s.x2, s.y]
  for (let i = 0; i < MAX_ROWS; i++) {
    const wall = Math.max(-Infinity, ...walls.filter(w => w.x <= left && wallAt(w, y, s.size)).map(w => w.x))
    const reach = Math.max(left - LEFT_REACH * s.size, wall)
    const near = (r: { y: number; x1: number; x2: number }) =>
      r.y > y + 0.4 * s.size && r.y - y <= ROW_GAP * s.size && r.x1 < right && r.x2 > reach
    const next = [...spots.filter(near), ...lines.filter(near)].sort((a, b) => a.y - b.y)[0]
    if (!next) return undefined
    const line = lines.find(l => l === next)
    if (line && !inBlock(line, spots, s.size)) return line.x1 <= left + 2 * s.size ? asCaption(line.words) : undefined
    if (!line) [left, right] = [Math.min(left, next.x1), Math.max(right, next.x2)]
    y = next.y
  }
  return undefined
}

const bare = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Each blank's section, or undefined; never one that only repeats the blank's own label. */
export function blankSections(spots: Spot[], words: Piece[], labels: (string | undefined)[], walls: Wall[] = []): (string | undefined)[] {
  const lines = wordLines(words, walls)
  return spots.map((s, i) => {
    const caption = captionOver(s, spots, lines, walls)
    const label = bare(labels[i] ?? '')
    return caption && !(label && (label.includes(bare(caption)) || bare(caption).includes(label))) ? caption : undefined
  })
}
