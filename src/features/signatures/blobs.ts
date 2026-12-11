// Keep pen lines, drop dark patches that are not writing (a shadowy hand,
// the table or a person past the paper's edge). Everything is O(pixels).
import { squareDistance } from './distance'

/** Extra pixels cleared around a dark patch, for its soft edge. */
const HALO = 2

interface Blob {
  area: number
  x0: number; y0: number; x1: number; y1: number
  /** Furthest any pixel sits from the blob's outline, in square steps: half the line's thickness. */
  half: number
  /** Pixels lying on the picture's border. */
  edge: number
  /** Next to a solid patch that was cleared. */
  nearSolid: boolean
}

/** Give each touching group of ink pixels (8 neighbours) a number from 1 up. */
function labelBlobs(alpha: Uint8Array, w: number, h: number): { labels: Int32Array; count: number } {
  const labels = new Int32Array(w * h)
  const stack = new Int32Array(w * h)
  let count = 0
  for (let start = 0; start < labels.length; start++) {
    if (!alpha[start] || labels[start]) continue
    labels[start] = ++count
    let top = 0
    stack[top++] = start
    while (top) {
      const i = stack[--top], x = i % w, y = (i - x) / w
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= h) continue
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, j = ny * w + nx
          if (nx < 0 || nx >= w || !alpha[j] || labels[j]) continue
          labels[j] = count
          stack[top++] = j
        }
      }
    }
  }
  return { labels, count }
}

const touches = (mask: Uint8Array, x: number, y: number, w: number, h: number) =>
  (x > 0 && mask[y * w + x - 1] > 0) || (x < w - 1 && mask[y * w + x + 1] > 0) ||
  (y > 0 && mask[(y - 1) * w + x] > 0) || (y < h - 1 && mask[(y + 1) * w + x] > 0)

function measureBlobs(labels: Int32Array, count: number, dist: Uint16Array, solid: Uint8Array, w: number, h: number): Blob[] {
  const blobs: Blob[] = Array.from({ length: count + 1 }, () =>
    ({ area: 0, x0: w, y0: h, x1: -1, y1: -1, half: 0, edge: 0, nearSolid: false }))
  for (let i = 0; i < labels.length; i++) {
    const id = labels[i]
    if (!id) continue
    const b = blobs[id], x = i % w, y = (i - x) / w
    b.area++
    if (x < b.x0) b.x0 = x
    if (x > b.x1) b.x1 = x
    if (y < b.y0) b.y0 = y
    if (y > b.y1) b.y1 = y
    if (dist[i] > b.half) b.half = dist[i]
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) b.edge++
    if (!b.nearSolid && touches(solid, x, y, w, h)) b.nearSolid = true
  }
  return blobs
}

/**
 * Clear the solid parts: everywhere a square much wider than a pen line fits
 * inside the ink (a hand, the table), plus a small halo. A pen line that runs
 * into such a patch keeps everything up to the patch. Pen crossings and
 * small filled loops are too small to count.
 */
function clearSolid(alpha: Uint8Array, w: number, h: number, maxHalf: number): Uint8Array {
  const solid = new Uint8Array(alpha.length)
  const inside = squareDistance(alpha, w, h, false)
  const core = new Uint8Array(alpha.length)
  let any = 0
  for (let i = 0; i < core.length; i++) any |= core[i] = inside[i] > maxHalf ? 1 : 0
  if (!any) return solid
  const { labels, count } = labelBlobs(core, w, h)
  const area = new Int32Array(count + 1)
  for (let i = 0; i < labels.length; i++) area[labels[i]]++
  const notBig = new Uint8Array(alpha.length)
  for (let i = 0; i < notBig.length; i++) notBig[i] = labels[i] && area[labels[i]] > 4 * maxHalf * maxHalf ? 0 : 1
  const fromBig = squareDistance(notBig, w, h, false)
  for (let i = 0; i < alpha.length; i++) {
    if (fromBig[i] > maxHalf + HALO) continue
    solid[i] = 1
    alpha[i] = 0
  }
  return solid
}

/**
 * A patch coming in from the picture's edge (solid, or a thin sliver lying
 * along the edge), or a small bit left beside a cleared patch.
 */
function isNotPen(b: Blob, maxHalf: number): boolean {
  if (b.nearSolid && b.area < 4 * maxHalf * maxHalf) return true
  if (!b.edge) return false
  const along = b.edge > 3 * maxHalf && b.edge > 0.5 * Math.max(b.x1 - b.x0 + 1, b.y1 - b.y0 + 1)
  const fill = b.area / ((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1))
  return along || (fill > 0.4 && b.half > maxHalf / 2)
}

/**
 * Clear (alpha 0) everything that is not a pen line. `maxHalf` is half the
 * thickest pen line we expect, in pixels. Changes `alpha` in place.
 */
export function dropNonInk(alpha: Uint8Array, w: number, h: number, maxHalf: number): void {
  const solid = clearSolid(alpha, w, h, maxHalf)
  const { labels, count } = labelBlobs(alpha, w, h)
  const blobs = measureBlobs(labels, count, squareDistance(alpha, w, h, true), solid, w, h)
  const drop = blobs.map((b, id) => id > 0 && isNotPen(b, maxHalf))
  for (let i = 0; i < alpha.length; i++) if (drop[labels[i]]) alpha[i] = 0
}
