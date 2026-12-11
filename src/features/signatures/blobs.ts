// Keep pen lines, drop dark patches that are not writing (a shadowy hand,
// the table or a person past the paper's edge). Everything is O(pixels).

interface Blob {
  area: number
  x0: number; y0: number; x1: number; y1: number
  /** Furthest any pixel sits from the blob's outline: half the line's thickness. */
  half: number
  touchesEdge: boolean
}

/** Steps from each ink pixel to the nearest non-ink pixel (outside the picture counts as non-ink). */
function distanceInside(alpha: Uint8Array, w: number, h: number): Uint16Array {
  const d = new Uint16Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (!alpha[i]) continue
      const up = y > 0 ? d[i - w] : 0, left = x > 0 ? d[i - 1] : 0
      d[i] = Math.min(up, left) + 1
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x
      if (!alpha[i]) continue
      const down = y < h - 1 ? d[i + w] : 0, right = x < w - 1 ? d[i + 1] : 0
      d[i] = Math.min(d[i], Math.min(down, right) + 1)
    }
  }
  return d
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

function measureBlobs(labels: Int32Array, count: number, dist: Uint16Array, w: number, h: number): Blob[] {
  const blobs: Blob[] = Array.from({ length: count + 1 }, () =>
    ({ area: 0, x0: w, y0: h, x1: -1, y1: -1, half: 0, touchesEdge: false }))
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
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) b.touchesEdge = true
  }
  return blobs
}

/** Too thick for a pen, or a solid patch coming in from the edge of the picture. */
function isNotPen(b: Blob, maxHalf: number): boolean {
  if (b.half > maxHalf) return true
  const fill = b.area / ((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1))
  return b.touchesEdge && fill > 0.4 && b.half > maxHalf / 2
}

/**
 * Clear (alpha 0) every blob that is not a pen line. `maxHalf` is half the
 * thickest pen line we expect, in pixels. Changes `alpha` in place.
 */
export function dropNonInk(alpha: Uint8Array, w: number, h: number, maxHalf: number): void {
  const { labels, count } = labelBlobs(alpha, w, h)
  const blobs = measureBlobs(labels, count, distanceInside(alpha, w, h), w, h)
  const drop = blobs.map((b, id) => id > 0 && isNotPen(b, maxHalf))
  for (let i = 0; i < alpha.length; i++) if (drop[labels[i]]) alpha[i] = 0
}
