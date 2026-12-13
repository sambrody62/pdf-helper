// Plain words for a blank line: the words just left of it on its line
// ("Case No. ____"), with a word ending the line right after it ("____ COUNTY"),
// else the small words just under it (court papers put "Petitioner" under the
// line), else the words just above it.
import type { Wall } from './blankRules'
import type { Piece } from './blankText'

/** A blank to write on, PDF units. y: where written text's baseline goes; line: the line's height on the page. */
export interface Spot { x1: number; x2: number; y: number; line: number; size: number }

/** How far left of a blank its label may start, in font sizes: far enough for a column of labels. */
const LEFT_REACH = 8
/** A wider gap between words on one line ends the label: what lies beyond is another column. */
const WORD_GAP = 4
/** Leader dots (". . . . ." or ".....") lead the eye across a gap to the blank or its line number. */
const LEADER = /(\s*\.){3,}/g
const LEADER_END = /(\.\s*){3,}$/
/** How far right of a blank a word that names it may start, in font sizes. */
const RIGHT_REACH = 1.5
const BELOW_GAP = 6
/** A caption in the same type as the writing is at most this many words. */
const CAPTION_WORDS = 6
const ABOVE_REACH = 30
const MAX_LABEL = 60

const sameLine = (y: number, s: Spot) => Math.abs(y - s.y) <= Math.max(3, 0.4 * s.size)
const across = (w: Piece, s: Spot) => w.x1 < s.x2 && w.x2 > s.x1

/** Words in left-to-right order, as one tidy phrase (no leading or trailing commas or colons). */
export function phrase(words: Piece[]): string | undefined {
  const sorted = [...words].sort((a, b) => a.x1 - b.x1)
  const text = sorted.map((w, i) => (i > 0 && w.x1 - sorted[i - 1].x2 > 0.15 * w.size ? ' ' : '') + w.str.trim()).join('')
  const tidy = text.replace(LEADER, ' ').replace(/\s+/g, ' ').replace(/^[\s,;:]+|[\s,;:]+$/g, '')
  return /[\p{L}\p{N}]/u.test(tidy) ? tidy : undefined
}

/** A long phrase keeps its end: the words nearest the blank. */
function shorten(text: string): string {
  if (text.length <= MAX_LABEL) return text
  const kept: string[] = []
  for (const w of text.split(' ').reverse()) {
    if ([w, ...kept].join(' ').length > MAX_LABEL - 1) break
    kept.unshift(w)
  }
  return `…${kept.join(' ')}`
}

/** True when a wall stands between x1 and x2 on the line at y. */
function walled(x1: number, x2: number, y: number, size: number, walls: Wall[]): boolean {
  return walls.some(w => w.x > x1 && w.x < x2 && w.y1 <= y + 0.7 * size && w.y2 >= y)
}

/** The words just left of a blank on its line, back to a wide gap, a wall or the blank before it. */
function leftWords(s: Spot, blanks: Spot[], words: Piece[], walls: Wall[]): Piece[] {
  const before = blanks.filter(b => b !== s && sameLine(b.y, s) && b.x2 <= s.x1 + 1)
  const from = Math.max(-Infinity, ...before.map(b => b.x2 - 1))
  const left = words
    .filter(w => sameLine(w.y, s) && w.x2 <= s.x1 + 1 && w.x1 >= from && !walled(w.x2 - 1, s.x1, s.y, s.size, walls))
    .sort((a, b) => b.x2 - a.x2)
  const kept: Piece[] = []
  let edge = s.x1
  for (const w of left) {
    const reach = kept.length === 0 ? LEFT_REACH * Math.max(w.size, s.size)
      : LEADER_END.test(w.str) ? Infinity : WORD_GAP * w.size
    if (edge - w.x2 > reach) break
    kept.push(w)
    edge = Math.min(edge, w.x1)
  }
  return kept
}

/** The words on the nearest line, by `distance`. */
function nearestLine(words: Piece[], distance: (w: Piece) => number): Piece[] {
  if (words.length === 0) return []
  const best = Math.min(...words.map(distance))
  return words.filter(w => distance(w) - best < 2)
}

/**
 * Small words just under a blank, no bigger than the writing on its line; words that
 * label the next blank on their own line are not its caption.
 */
function belowWords(s: Spot, blanks: Spot[], words: Piece[]): Piece[] {
  const gap = (w: Piece) => s.line - (w.y + 0.75 * w.size)
  const under = words.filter(w => across(w, s) && w.y < s.line && gap(w) >= -2 && gap(w) <= BELOW_GAP && w.size <= s.size + 0.1)
  const others = blanks.filter(b => b !== s && under.some(w => sameLine(w.y, b)))
  const taken = new Set(others.flatMap(b => leftWords(b, blanks, words, [])))
  return nearestLine(under.filter(w => !taken.has(w)), gap)
}

/** The captions printed under a blank, left to right: words split where a wide gap parts them. */
export function captionsUnder(s: Spot, blanks: Spot[], words: Piece[]): Piece[][] {
  const groups: Piece[][] = []
  for (const w of belowWords(s, blanks, words).sort((a, b) => a.x1 - b.x1)) {
    const last = groups[groups.length - 1]
    const end = last && Math.max(...last.map(p => p.x2))
    if (last && w.x1 - end <= WORD_GAP * w.size) last.push(w)
    else groups.push([w])
  }
  return groups
}

/**
 * The caption under a blank: one set at the blank's start or centred under it, in smaller
 * type or a few words. Words set off to one side ("[ ] See attached") belong to something
 * else, and a sentence in the line's own type is the next line of text.
 */
function captionWords(s: Spot, blanks: Spot[], words: Piece[]): Piece[] {
  const groups = captionsUnder(s, blanks, words)
  if (groups.length !== 1) return groups.flat()
  const [x1, x2] = [Math.min(...groups[0].map(w => w.x1)), Math.max(...groups[0].map(w => w.x2))]
  const atStart = x1 - s.x1 <= 2 * s.size
  const centred = Math.abs((x1 + x2) / 2 - (s.x1 + s.x2) / 2) <= 0.2 * (s.x2 - s.x1)
  const small = groups[0].every(w => w.size < s.size - 0.5)
  const short = groups[0].map(w => w.str).join(' ').trim().split(/\s+/).length <= CAPTION_WORDS
  return (atStart || centred) && (small || short) ? groups[0] : []
}

/** One or two words that end the line just right of a blank ("____ COUNTY"); none when more follows. */
function rightWords(s: Spot, blanks: Spot[], words: Piece[], walls: Wall[]): Piece[] {
  if (blanks.some(b => b !== s && sameLine(b.y, s) && b.x1 >= s.x2 - 1)) return []
  const right = words
    .filter(w => sameLine(w.y, s) && w.x1 >= s.x2 - 1 && !walled(s.x2, w.x1 + 1, s.y, s.size, walls))
    .sort((a, b) => a.x1 - b.x1)
  const first = right[0]
  if (!first || first.x1 - s.x2 > RIGHT_REACH * s.size || !/^\s*\p{L}/u.test(first.str)) return []
  return right.map(w => w.str).join(' ').trim().split(/\s+/).length <= 2 ? right : []
}

function aboveWords(s: Spot, words: Piece[]): Piece[] {
  const rise = (w: Piece) => w.y - s.y
  return nearestLine(words.filter(w => across(w, s) && !sameLine(w.y, s) && rise(w) > 0 && rise(w) <= ABOVE_REACH), rise)
}

/** What a blank asks for, from the words on its line or just under it; undefined when none. */
export function lineLabel(s: Spot, blanks: Spot[], words: Piece[], walls: Wall[] = []): string | undefined {
  const left = phrase(leftWords(s, blanks, words, walls))
  const right = phrase(rightWords(s, blanks, words, walls))
  // Words on both sides read as one phrase with the blank in it: "CIRCUIT COURT ___ COUNTY".
  const text = (left && right ? `${left} ___ ${right}` : left ?? right) ?? phrase(captionWords(s, blanks, words))
  return text && shorten(text)
}

const SIGN = /\bsign(ature)?\b/i
/** Words that mean the line is for something else: a date, or the signer's printed name. */
const NOT_SIGNING = /^\W*dated?\b|\b(print|printed|type|typed|name)\b/i

/** The words ask for a signature ("Signature of Applicant"), not a date or a printed name. */
export const asksToSign = (t: string | undefined) => !!t && SIGN.test(t) && !NOT_SIGNING.test(t)

/**
 * The words that make this a line to sign on (its label, or the caption under it), or undefined when it is not one.
 * Signing is done with the Sign tool, not typed.
 */
export function signingWords(s: Spot, blanks: Spot[], words: Piece[], label: string | undefined): string | undefined {
  if (asksToSign(label)) return label
  const caption = phrase(captionWords(s, blanks, words))
  return asksToSign(caption) ? shorten(caption!) : undefined
}

/** What a blank asks for, from the words around it; undefined when none are close. */
export function blankLabel(s: Spot, blanks: Spot[], words: Piece[], walls: Wall[] = []): string | undefined {
  const text = lineLabel(s, blanks, words, walls) ?? phrase(aboveWords(s, words))
  return text && shorten(text)
}
