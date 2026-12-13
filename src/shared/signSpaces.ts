// A place to sign with no line printed under it: "Signature of U.S. person ▶" and empty room after it,
// up to the next words ("Date ▶"), the way the W-9 is set.
import { asksToSign, type Spot } from './blankLabels'
import type { Rule } from './blankRules'
import type { Piece } from './blankText'

const STARTS = /^signature\b/i
/** Room to sign in, at least, in PDF units (about two inches). */
const MIN_ROOM = 150
/** Space kept clear of the words on either side. */
const PAD = 6
/** Nothing is printed this close to the page's edge (PDF units). */
const EDGE = 18
/** A signature needs at least this much height, as a font size. */
const SIGN_SIZE = 10
const MAX_WORDS = 6

/** The caption: the "Signature…" words, with the line printed just under them at the same start ("U.S. person"). */
function captionOf(w: Piece, words: Piece[]): Piece[] {
  const under = words.find(o => o !== w && Math.abs(o.x1 - w.x1) <= 2 && o.y < w.y && w.y - o.y <= 1.3 * w.size)
  return under ? [w, under] : [w]
}

/** Empty room right of a "Signature…" caption with no line drawn or typed near it. */
export function signSpaces(words: Piece[], lines: Rule[], runs: Piece[], width: number): (Spot & { label: string })[] {
  return words.filter(w => STARTS.test(w.str.trim())).flatMap(w => {
    const caption = captionOf(w, words)
    const label = caption.map(p => p.str.trim()).join(' ').replace(/[\s►▶]+$/, '')
    if (!asksToSign(label) || label.split(' ').length > MAX_WORDS) return []
    const base = Math.min(...caption.map(p => p.y))
    const [low, high] = [base - w.size, w.y + 2 * w.size]
    const x1 = Math.max(...caption.map(p => p.x2)) + PAD
    const next = words.filter(o => o.x1 >= x1 - PAD && o.y >= base - 1 && o.y <= w.y + 1).sort((a, b) => a.x1 - b.x1)[0]
    const x2 = (next ? next.x1 : width - EDGE) - PAD
    const drawn = [...lines, ...runs].some(r => r.y >= low && r.y <= high && r.x1 < x2 && r.x2 > w.x1)
    if (drawn || x2 - x1 < MIN_ROOM) return []
    return [{ x1, x2, y: base, line: base, size: Math.max(w.size, SIGN_SIZE), label }]
  })
}
