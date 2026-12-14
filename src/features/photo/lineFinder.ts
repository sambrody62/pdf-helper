// Blank lines in a straightened photo of a page, found by scanning rows of
// pixels: long, thin, nearly solid dark runs are lines. Lines that meet an
// up-and-down line are box sides or table borders, lines with writing just
// over them are already filled, and full-width lines are dividers.
import type { PhotoLine } from '../../shared/photoLines'
import { otsu } from './corners'

/** A dark stretch across rows: x1..x2 (inclusive), rows y1..y2, `ink` dark pixels in it. */
interface Bar { x1: number; x2: number; y1: number; y2: number; ink: number }

/** Light pixels a line may skip (a speck of glare) without breaking. */
const GAP = 2
/** Share of a stretch that must be dark to be part of a line, not a row through letters. */
const SOLID = 0.85

/** One row's dark stretches at least `min` long and nearly solid. */
function rowPieces(dark: Uint8Array, row: number, w: number, min: number): { x1: number; x2: number; ink: number }[] {
  const out: { x1: number; x2: number; ink: number }[] = []
  let x = 0
  while (x < w) {
    if (!dark[row + x]) { x++; continue }
    let end = x, ink = 0, gap = 0
    for (let k = x; k < w && gap <= GAP; k++) {
      if (dark[row + k]) { ink++; end = k; gap = 0 } else gap++
    }
    if (end - x + 1 >= min && ink >= SOLID * (end - x + 1)) out.push({ x1: x, x2: end, ink })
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

/** Clear rows over the line, up to `cap`: where writing or print first shows over its length. */
function roomAbove(dark: Uint8Array, w: number, b: Bar, cap: number): number {
  const len = b.x2 - b.x1 + 1
  for (let k = 1; k <= cap; k++) {
    const y = b.y1 - k
    if (y < 0) return k - 1
    let ink = 0
    for (let x = b.x1; x <= b.x2; x++) ink += dark[y * w + x]
    if (ink > Math.max(2, 0.03 * len)) return k - 1
  }
  return cap
}

/** The blank lines on a straightened grey page (`w`×`h`), top to bottom, as page fractions. */
export function findPhotoLines(grey: Uint8Array, w: number, h: number): PhotoLine[] {
  const t = otsu(grey)
  const dark = grey.map(v => (v <= t ? 1 : 0))
  const thin = Math.max(4, 0.006 * h)
  const touch = 3 + 0.004 * w
  const walls = bars(transposed(dark, w, h), h, w, Math.max(6, 0.015 * h))
    .filter(b => b.x2 - b.x1 >= 0.02 * h && b.ink / (b.x2 - b.x1 + 1) <= thin)
  const meetsWall = (b: Bar) => walls.some(v => v.y2 >= b.x1 - touch && v.y1 <= b.x2 + touch
    && v.x2 >= b.y1 - touch && v.x1 <= b.y2 + touch)
  const lines = bars(dark, w, h, Math.max(6, 0.015 * w)).filter(b => {
    const len = b.x2 - b.x1 + 1
    const inside = b.x1 > 0.02 * w && b.x2 < 0.98 * w && b.y1 > 0.02 * h && b.y2 < 0.98 * h
    return inside && len >= 0.06 * w && len <= 0.9 * w && b.ink / len <= thin && b.y2 - b.y1 <= 0.02 * h && !meetsWall(b)
  })
  const cap = Math.round(0.04 * h)
  return lines
    .map(b => ({ b, room: roomAbove(dark, w, b, cap) }))
    .filter(({ room }) => room >= 0.012 * h)
    .sort((p, q) => p.b.y1 - q.b.y1 || p.b.x1 - q.b.x1)
    .map(({ b, room }) => ({ x1: b.x1 / w, x2: (b.x2 + 1) / w, y: b.y1 / h, room: room / h }))
}
