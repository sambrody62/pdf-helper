// Plain words for a blank line: the words just left of it on its line
// ("Case No. ____"), else the small words just under it (court papers put
// "Petitioner" under the line), else the words just above it.
import type { Piece } from './blankText'

/** A blank to write on, PDF units. y: where written text's baseline goes; line: the line's height on the page. */
export interface Spot { x1: number; x2: number; y: number; line: number; size: number }

const LEFT_REACH = 60
const BELOW_GAP = 6
const ABOVE_REACH = 30
const MAX_LABEL = 60

const sameLine = (y: number, s: Spot) => Math.abs(y - s.y) <= Math.max(3, 0.4 * s.size)
const across = (w: Piece, s: Spot) => w.x1 < s.x2 && w.x2 > s.x1

/** Words in left-to-right order, as one tidy phrase (no leading or trailing commas or colons). */
function phrase(words: Piece[]): string | undefined {
  const sorted = [...words].sort((a, b) => a.x1 - b.x1)
  const text = sorted.map((w, i) => (i > 0 && w.x1 - sorted[i - 1].x2 > 0.15 * w.size ? ' ' : '') + w.str.trim()).join('')
  const tidy = text.replace(/^[\s,;:]+|[\s,;:]+$/g, '')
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

function leftWords(s: Spot, blanks: Spot[], words: Piece[]): Piece[] {
  const before = blanks.filter(b => b !== s && sameLine(b.y, s) && b.x2 <= s.x1 + 1)
  const from = Math.max(-Infinity, ...before.map(b => b.x2 - 1))
  const left = words.filter(w => sameLine(w.y, s) && w.x2 <= s.x1 + 1 && w.x1 >= from)
  const nearest = Math.max(...left.map(w => w.x2))
  return s.x1 - nearest <= LEFT_REACH ? left : []
}

/** The words on the nearest line, by `distance`. */
function nearestLine(words: Piece[], distance: (w: Piece) => number): Piece[] {
  if (words.length === 0) return []
  const best = Math.min(...words.map(distance))
  return words.filter(w => distance(w) - best < 2)
}

function belowWords(s: Spot, words: Piece[]): Piece[] {
  const gap = (w: Piece) => s.line - (w.y + 0.75 * w.size)
  return nearestLine(words.filter(w => across(w, s) && w.y < s.line && gap(w) >= -2 && gap(w) <= BELOW_GAP), gap)
}

function aboveWords(s: Spot, words: Piece[]): Piece[] {
  const rise = (w: Piece) => w.y - s.y
  return nearestLine(words.filter(w => across(w, s) && !sameLine(w.y, s) && rise(w) > 0 && rise(w) <= ABOVE_REACH), rise)
}

/** What a blank asks for, from the words around it; undefined when none are close. */
export function blankLabel(s: Spot, blanks: Spot[], words: Piece[]): string | undefined {
  const text = phrase(leftWords(s, blanks, words)) ?? phrase(belowWords(s, words)) ?? phrase(aboveWords(s, words))
  return text && shorten(text)
}
