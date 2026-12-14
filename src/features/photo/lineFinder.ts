// Blank lines in a straightened photo of a page, found by scanning rows of
// pixels: long, thin, nearly solid dark runs are lines. Lines that meet an
// up-and-down line are box sides or table borders, lines with writing just
// over them are already filled, and full-width lines are dividers.
import type { PhotoLine } from '../../shared/photoLines'
import { otsu } from './corners'
import { level } from './levels'

/** A dark stretch across rows: x1..x2 (inclusive), rows y1..y2, `ink` dark pixels in it. */
interface Bar { x1: number; x2: number; y1: number; y2: number; ink: number }

/** Light pixels a line may skip (a speck of glare) without breaking. */
const GAP = 2
/** Share of the pixels around a point that must be dark for it to be part of a line, not a row through letters. */
const SOLID = 0.85
/** A pixel this much darker than the paper (a share of its brightness) can be part of a line. */
const FAINT = 0.25
/** Half the width of "around a point". */
const NEAR = 4

/**
 * One row's dark stretches at least `min` long. A pixel counts when nearly all the pixels around it are dark,
 * so a line that runs straight into printed letters ("State____Zip") is found without the letters.
 */
function rowPieces(dark: Uint8Array, row: number, w: number, min: number): { x1: number; x2: number; ink: number }[] {
  const sum = new Int32Array(w + 1)
  for (let x = 0; x < w; x++) sum[x + 1] = sum[x] + dark[row + x]
  const solid = (x: number) => {
    const a = Math.max(0, x - NEAR), b = Math.min(w, x + NEAR + 1)
    return sum[b] - sum[a] >= SOLID * (b - a)
  }
  const out: { x1: number; x2: number; ink: number }[] = []
  let x = 0
  while (x < w) {
    if (!solid(x)) { x++; continue }
    let end = x, gap = 0
    for (let k = x; k < w && gap <= GAP; k++) {
      if (solid(k)) { end = k; gap = 0 } else gap++
    }
    // The ends of a line are a few pixels past where "around" is still nearly all dark.
    let x1 = Math.max(0, x - NEAR), x2 = Math.min(w - 1, end + NEAR)
    while (x1 < x && !dark[row + x1]) x1++
    while (x2 > end && !dark[row + x2]) x2--
    if (x2 - x1 + 1 >= min) out.push({ x1, x2, ink: sum[x2 + 1] - sum[x1] })
    x = end + 1
  }
  return out
}

/** Pieces on touching rows that touch or overlap become one bar. */
function bars(dark: Uint8Array, w: number, h: number, min: number): Bar[] {
  const done: Bar[] = []
  let open: (Bar & { last: number })[] = []
  for (let y = 0; y < h; y++) {
    for (const p of rowPieces(dark, y * w, w, min)) {
      const bar = open.find(b => b.last >= y - 1 && p.x1 <= b.x2 + 2 * GAP && p.x2 >= b.x1 - 2 * GAP)
      if (!bar) { open.push({ ...p, y1: y, y2: y, last: y }); continue }
      Object.assign(bar, { x1: Math.min(bar.x1, p.x1), x2: Math.max(bar.x2, p.x2), y2: y, last: y, ink: bar.ink + p.ink })
    }
    done.push(...open.filter(b => b.last < y))
    open = open.filter(b => b.last === y)
  }
  return [...done, ...open]
}

/** The mask turned on its side, so columns can be scanned as rows. */
function transposed(dark: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[x * h + y] = dark[y * w + x]
  return out
}

/**
 * Clear rows over the line, up to `cap`: where writing or print first shows over its middle. Its ends are
 * left out: the printed label it runs into ("Zip") stands over them.
 */
function roomAbove(dark: Uint8Array, w: number, b: Bar, cap: number): number {
  const trim = Math.round(0.1 * (b.x2 - b.x1 + 1))
  const x1 = b.x1 + trim, x2 = b.x2 - trim, len = x2 - x1 + 1
  for (let k = 1; k <= cap; k++) {
    const y = b.y1 - k
    if (y < 0) return k - 1
    let ink = 0
    for (let x = x1; x <= x2; x++) ink += dark[y * w + x]
    if (ink > Math.max(2, 0.03 * len)) return k - 1
  }
  return cap
}

/** An up-and-down line: a box side or a table wall, at x from top to bottom. */
interface Wall { x: number; top: number; bottom: number }

/** The up-and-down lines, found by scanning the mask turned on its side. */
function wallsOf(dark: Uint8Array, w: number, h: number, thin: number): Wall[] {
  return bars(transposed(dark, w, h), h, w, Math.max(6, 0.015 * h))
    .filter(b => b.x2 - b.x1 >= 0.02 * h && b.ink / (b.x2 - b.x1 + 1) <= thin)
    .map(b => ({ x: (b.y1 + b.y2) / 2, top: b.x1, bottom: b.x2 }))
}

/**
 * Bars that are part of a box: they meet a side (a photo line doesn't quite reach one, so a side within 2% of
 * the width past its right end counts), sit end to end with bars that do, or lie between two sides at the height where both
 * sides end (what is left of a top or bottom edge that faded in the photo).
 */
function boxEdges(all: Bar[], walls: Wall[], w: number, h: number): Set<Bar> {
  // A line's right end may stop a little short of a box side; its left end starts after a label, or close
  // to a column's divider without belonging to it.
  const right = 3 + 0.02 * w, left = 0.005 * w, end = 2 + 0.002 * h
  const meetsWall = (b: Bar) => walls.some(v => v.x >= b.x1 - left && v.x <= b.x2 + right
    && v.bottom >= b.y1 - right && v.top <= b.y2 + right)
  const endsAt = (v: Wall, b: Bar) => Math.min(Math.abs(v.top - b.y1), Math.abs(v.bottom - b.y2)) <= end
  const betweenEnds = (b: Bar) => walls.some(v => v.x < b.x1 && endsAt(v, b)) && walls.some(v => v.x > b.x2 && endsAt(v, b))
  const out = new Set<Bar>(all.filter(betweenEnds))
  const sorted = [...all].sort((a, b) => a.y1 - b.y1 || a.x1 - b.x1)
  let run: Bar[] = []
  const close = () => { if (run.some(meetsWall)) run.forEach(b => out.add(b)); run = [] }
  for (const b of sorted) {
    const last = run[run.length - 1]
    const joins = last && Math.abs(b.y1 - last.y1) <= 2 && b.x1 - last.x2 <= 0.02 * w && b.x1 > last.x2
    if (!joins) close()
    run.push(b)
  }
  close()
  return out
}

/** Share of the rows between two lines that are dark in the few columns around x (a box side, even dotted). */
function sideInk(dark: Uint8Array, w: number, x: number, top: number, bottom: number): number {
  let rows = 0
  for (let y = top; y < bottom; y++) {
    for (let k = Math.max(0, x - 2); k <= Math.min(w - 1, x + 2); k++) if (dark[y * w + k]) { rows++; break }
  }
  return bottom > top ? rows / (bottom - top) : 0
}

/** Lines that are the top and bottom of a small box: same ends, close together, joined by sides (even dotted). */
function boxPairs(lines: Bar[], dark: Uint8Array, w: number, h: number): Set<Bar> {
  const out = new Set<Bar>()
  for (const a of lines) {
    for (const b of lines) {
      const gap = b.y1 - a.y2
      if (gap <= 0 || gap > 0.04 * h || Math.abs(a.x1 - b.x1) > 0.01 * w || Math.abs(a.x2 - b.x2) > 0.01 * w) continue
      const sides = [a.x1, a.x2].map(x => sideInk(dark, w, x, a.y2 + 1, b.y1))
      if (sides.every(v => v >= 0.4)) { out.add(a); out.add(b) }
    }
  }
  return out
}

/** Print hanging straight under the line's middle (two rows down): the tops of letters, not a line. */
function lettersBelow(dark: Uint8Array, w: number, h: number, b: Bar): boolean {
  const y = b.y2 + 2
  if (y >= h) return false
  const trim = Math.round(0.1 * (b.x2 - b.x1 + 1))
  let ink = 0
  for (let x = b.x1 + trim; x <= b.x2 - trim; x++) ink += dark[y * w + x]
  return ink > 0.25 * (b.x2 - b.x1 + 1 - 2 * trim)
}

/** The blank lines on a straightened grey page (`w`×`h`), top to bottom, as page fractions. */
export function findPhotoLines(grey: Uint8Array, w: number, h: number): PhotoLine[] {
  const t = otsu(grey)
  // Dark: below the split, or clearly darker than the paper (underscores often print light grey).
  const cut = t + FAINT * Math.max(0, level(grey, 0.9) - t)
  const dark = grey.map(v => (v <= cut ? 1 : 0))
  const thin = Math.max(4, 0.006 * h)
  const all = bars(dark, w, h, Math.max(6, 0.015 * w))
  const border = boxEdges(all, wallsOf(dark, w, h, thin), w, h)
  const lines = all.filter(b => {
    const len = b.x2 - b.x1 + 1
    const inside = b.x1 > 0.02 * w && b.x2 < 0.98 * w && b.y1 > 0.02 * h && b.y2 < 0.98 * h
    return inside && len >= 0.04 * w && len <= 0.9 * w && b.ink / len <= thin && b.y2 - b.y1 <= 0.02 * h && !border.has(b) && !lettersBelow(dark, w, h, b)
  })
  const boxes = boxPairs(lines, dark, w, h)
  const cap = Math.round(0.04 * h)
  return lines.filter(b => !boxes.has(b))
    .map(b => ({ b, room: roomAbove(dark, w, b, cap) }))
    .filter(({ room }) => room >= 0.012 * h)
    .sort((p, q) => p.b.y1 - q.b.y1 || p.b.x1 - q.b.x1)
    .map(({ b, room }) => ({ x1: b.x1 / w, x2: (b.x2 + 1) / w, y: b.y1 / h, room: room / h }))
}
