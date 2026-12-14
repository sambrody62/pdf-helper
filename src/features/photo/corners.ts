// Find the paper in a photo: the biggest light patch, its outline, and the
// four corners of that outline. Works on a small grey copy of the photo.
import type { Pt, Quad } from './homography'

/** The paper must cover at least this share of the photo. */
const MIN_SHARE = 0.12
/** The patch must fill this share of its four-cornered outline (a page, not an L or a blob). */
const MIN_FILL = 0.85

/** Grey level that best splits the picture into dark and light (Otsu's method). Light is above it. */
export function otsu(grey: Uint8Array): number {
  const hist = new Float64Array(256)
  for (const v of grey) hist[v]++
  let sum = 0
  for (let i = 0; i < 256; i++) sum += i * hist[i]
  let below = 0, belowSum = 0, best = 0, last = 0, bestScore = -1
  for (let t = 0; t < 256; t++) {
    below += hist[t]
    belowSum += t * hist[t]
    const above = grey.length - below
    if (!below || !above) continue
    const gap = belowSum / below - (sum - belowSum) / above
    const score = below * above * gap * gap
    if (score > bestScore) { bestScore = score; best = last = t } else if (score === bestScore) last = t
  }
  // With an empty stretch of greys between the two groups, any level in it splits them: take its middle.
  return Math.round((best + last) / 2)
}

/** Each row's leftmost and rightmost pixel of the biggest touching patch of `mask` (4 neighbours). */
function biggestPatch(mask: Uint8Array, w: number, h: number): { left: Int32Array; right: Int32Array } {
  const label = new Int32Array(w * h)
  const stack = new Int32Array(w * h)
  let best = 0, bestSize = 0, count = 0
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || label[start]) continue
    label[start] = ++count
    let top = 0, size = 0
    stack[top++] = start
    while (top) {
      const i = stack[--top], x = i % w
      size++
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= mask.length || !mask[j] || label[j]) continue
        label[j] = count
        stack[top++] = j
      }
    }
    if (size > bestSize) { bestSize = size; best = count }
  }
  const left = new Int32Array(h).fill(-1), right = new Int32Array(h).fill(-1)
  for (let i = 0; i < label.length; i++) {
    if (label[i] !== best || !best) continue
    const x = i % w, y = (i - x) / w
    if (left[y] < 0) left[y] = x
    right[y] = x
  }
  return { left, right }
}

const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)

/** The convex outline around the points (monotone chain), in turning order. */
export function hull(points: Pt[]): Pt[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  const half = (list: Pt[]) => {
    const out: Pt[] = []
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop()
      out.push(p)
    }
    out.pop()
    return out
  }
  return [...half(pts), ...half([...pts].reverse())]
}

/** Shoelace area of a polygon. */
const area = (poly: Pt[]) => Math.abs(poly.reduce((s, p, i) => s + cross({ x: 0, y: 0 }, p, poly[(i + 1) % poly.length]), 0)) / 2

/** Corners in turning order, starting from the one nearest the top left (dots dragged past each other go back in order). */
export function orderCorners(pts: Pt[]): Quad {
  const cx = pts.reduce((s, p) => s + p.x, 0) / 4, cy = pts.reduce((s, p) => s + p.y, 0) / 4
  const round = [...pts].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx))
  const start = round.reduce((best, p, i) => (p.x + p.y < round[best].x + round[best].y ? i : best), 0)
  return [0, 1, 2, 3].map(k => round[(start + k) % 4]) as Quad
}

/**
 * Four corners on an outline: the two points furthest apart (a page's diagonal),
 * then the point furthest from that diagonal on each side.
 */
export function quadOf(outline: Pt[]): Quad | null {
  let a = 0, c = 0, far = -1
  for (let i = 0; i < outline.length; i++) {
    for (let j = i + 1; j < outline.length; j++) {
      const d = (outline[i].x - outline[j].x) ** 2 + (outline[i].y - outline[j].y) ** 2
      if (d > far) { far = d; a = i; c = j }
    }
  }
  let b = -1, d = -1, bestB = 0, bestD = 0
  outline.forEach((p, i) => {
    const s = cross(outline[a], outline[c], p)
    if (s > bestB) { bestB = s; b = i }
    if (-s > bestD) { bestD = -s; d = i }
  })
  return b < 0 || d < 0 ? null : orderCorners([outline[a], outline[b], outline[c], outline[d]])
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)

/**
 * Corners (in order) that can be a page in a `w`×`h` photo: bulging outward at every corner, covering at
 * least 5% of the photo, no side shorter than a tenth of the photo, and no longer than 2.5 times its width.
 */
export function pageLike(q: Quad, w: number, h: number): boolean {
  const turns = q.map((p, i) => cross(p, q[(i + 1) % 4], q[(i + 2) % 4]))
  if (!(turns.every(t => t > 0) || turns.every(t => t < 0))) return false
  if (area(q) < 0.05 * w * h || q.some((p, i) => dist(p, q[(i + 1) % 4]) < 0.1 * Math.min(w, h))) return false
  const across = (dist(q[0], q[1]) + dist(q[3], q[2])) / 2, down = (dist(q[0], q[3]) + dist(q[1], q[2])) / 2
  return across / down >= 0.4 && across / down <= 2.5
}

/** The paper's four corners in a grey photo (`w`×`h`), or null when no page-shaped light patch is found. */
export function findPaper(grey: Uint8Array, w: number, h: number): Quad | null {
  const t = otsu(grey)
  const { left, right } = biggestPatch(grey.map(v => (v > t ? 1 : 0)), w, h)
  const edge: Pt[] = []
  let filled = 0
  for (let y = 0; y < h; y++) {
    if (left[y] < 0) continue
    filled += right[y] - left[y] + 1
    edge.push({ x: left[y], y }, { x: left[y], y: y + 1 }, { x: right[y] + 1, y }, { x: right[y] + 1, y: y + 1 })
  }
  if (filled < MIN_SHARE * w * h) return null
  const quad = quadOf(hull(edge))
  return quad && filled >= MIN_FILL * area(quad) ? quad : null
}
