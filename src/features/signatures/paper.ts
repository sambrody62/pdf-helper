// How bright the bare paper is at every pixel, so shadows and uneven light
// can be divided out. Every step is O(pixels), whatever the window size.

type LineFn = (src: Float32Array, dst: Float32Array, n: number, r: number, queue: Int32Array) => void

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

/** Darkest value within r on each side, along one line (monotonic queue). */
function lineMin(src: Float32Array, dst: Float32Array, n: number, r: number, queue: Int32Array): void {
  let head = 0, tail = 0
  for (let i = 0; i < n + r; i++) {
    if (i < n) {
      while (tail > head && src[queue[tail - 1]] >= src[i]) tail--
      queue[tail++] = i
    }
    const out = i - r
    if (out < 0) continue
    while (queue[head] < out - r) head++
    dst[out] = src[queue[head]]
  }
}

/** Run `lineFn` along every row, then every column: the (2r+1)-square around each pixel. */
function squareFilter(src: Float32Array, w: number, h: number, r: number, lineFn: LineFn): Float32Array {
  const rows = new Float32Array(src.length)
  const queue = new Int32Array(Math.max(w, h))
  const line = new Float32Array(Math.max(w, h))
  const lineOut = new Float32Array(Math.max(w, h))
  for (let y = 0; y < h; y++) {
    lineFn(src.subarray(y * w, y * w + w), rows.subarray(y * w, y * w + w), w, r, queue)
  }
  const out = new Float32Array(src.length)
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) line[y] = rows[y * w + x]
    lineFn(line, lineOut, h, r, queue)
    for (let y = 0; y < h; y++) out[y * w + x] = lineOut[y]
  }
  return out
}

/** Brightest value in the (2r+1)-square around each pixel. Wipes out pen lines thinner than the square. */
export const maxFilter = (src: Float32Array, w: number, h: number, r: number) => squareFilter(src, w, h, r, lineMax)

/** Darkest value in the (2r+1)-square around each pixel. */
export const minFilter = (src: Float32Array, w: number, h: number, r: number) => squareFilter(src, w, h, r, lineMin)

/**
 * Paper brightness under each pixel: the max wipes out pen lines thinner than
 * the square, the min then puts back the true edges of shadows, so a sharp
 * shadow edge stays sharp instead of leaving a grey band.
 */
export function paperLight(grey: Float32Array, w: number, h: number, r: number): Float32Array {
  return minFilter(maxFilter(grey, w, h, r), w, h, r)
}

/** "Ink" this close to the grey of nearby paper is really paper in a shadow. */
const SAME_AS_PAPER = 0.9

/** Darkest value of each 2x2 block: half the width and height (rounded up). */
function shrinkMin(src: Float32Array, w: number, h: number): { img: Float32Array; w: number; h: number } {
  const sw = Math.ceil(w / 2), sh = Math.ceil(h / 2)
  const img = new Float32Array(sw * sh).fill(Infinity)
  for (let y = 0; y < h; y++) {
    const row = (y >> 1) * sw
    for (let x = 0; x < w; x++) {
      const j = row + (x >> 1), v = src[y * w + x]
      if (v < img[j]) img[j] = v
    }
  }
  return { img, w: sw, h: sh }
}

/**
 * Clear (alpha 0) any "ink" pixel that is not clearly darker than the darkest
 * plain paper within about r of it (looked up at half size, for speed).
 * Catches the corners of sharp shadows that paperLight cannot follow.
 * Changes `alpha` in place.
 */
export function clearShadowedPaper(alpha: Uint8Array, grey: Float32Array, w: number, h: number, r: number): void {
  const paper = new Float32Array(grey.length)
  for (let i = 0; i < grey.length; i++) paper[i] = alpha[i] ? Infinity : grey[i]
  const small = shrinkMin(paper, w, h)
  const darkest = minFilter(small.img, small.w, small.h, Math.ceil(r / 2))
  for (let y = 0; y < h; y++) {
    const row = (y >> 1) * small.w
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (alpha[i] && grey[i] >= darkest[row + (x >> 1)] * SAME_AS_PAPER) alpha[i] = 0
    }
  }
}
