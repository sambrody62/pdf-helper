// How bright the bare paper is at every pixel, so shadows and uneven light
// can be divided out. Every step is O(pixels), whatever the window size.

/** Brightest value within r on each side, along one line (monotonic queue). */
function lineMax(src: Float32Array, dst: Float32Array, n: number, r: number, queue: Int32Array): void {
  let head = 0, tail = 0
  for (let i = 0; i < n + r; i++) {
    if (i < n) {
      while (tail > head && src[queue[tail - 1]] <= src[i]) tail--
      queue[tail++] = i
    }
    const out = i - r
    if (out < 0) continue
    while (queue[head] < out - r) head++
    dst[out] = src[queue[head]]
  }
}

/** Brightest value in the (2r+1)-square around each pixel. Wipes out pen lines thinner than the square. */
export function maxFilter(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const rows = new Float32Array(src.length)
  const queue = new Int32Array(Math.max(w, h))
  const line = new Float32Array(Math.max(w, h))
  const lineOut = new Float32Array(Math.max(w, h))
  for (let y = 0; y < h; y++) {
    lineMax(src.subarray(y * w, y * w + w), rows.subarray(y * w, y * w + w), w, r, queue)
  }
  const out = new Float32Array(src.length)
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) line[y] = rows[y * w + x]
    lineMax(line, lineOut, h, r, queue)
    for (let y = 0; y < h; y++) out[y * w + x] = lineOut[y]
  }
  return out
}

/** Average of the (2r+1)-square around each pixel (clipped at the edges), using a summed table. */
export function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const sw = w + 1
  const sum = new Float64Array(sw * (h + 1))
  for (let y = 0; y < h; y++) {
    let row = 0
    for (let x = 0; x < w; x++) {
      row += src[y * w + x]
      sum[(y + 1) * sw + x + 1] = sum[y * sw + x + 1] + row
    }
  }
  const out = new Float32Array(src.length)
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1)
      const total = sum[y1 * sw + x1] - sum[y0 * sw + x1] - sum[y1 * sw + x0] + sum[y0 * sw + x0]
      out[y * w + x] = total / ((y1 - y0) * (x1 - x0))
    }
  }
  return out
}

/** Paper brightness under each pixel: strokes erased by the max, then smoothed. */
export function paperLight(grey: Float32Array, w: number, h: number, r: number): Float32Array {
  return boxBlur(maxFilter(grey, w, h, r), w, h, r)
}
