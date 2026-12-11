import { dropNonInk } from './blobs'
import { clearShadowedPaper, paperLight } from './paper'

/** Same shape as the browser's ImageData (RGBA, row by row). */
export interface InkImage {
  data: Uint8ClampedArray
  width: number
  height: number
}

/** Colour the ink is redrawn in (the app's dark text colour). */
const INK = [15, 23, 42]
/** Pixel / paper-light ratios: at or below SOLID is full ink, at or above CLEAR is paper. */
const SOLID = 0.45
const CLEAR = 0.8
/** Places lit less than this share of the brightest paper are not paper at all (table, person). */
const OFF_PAPER = 0.5

const toGrey = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b

function greyOf(img: InkImage): Float32Array {
  const { data } = img
  const grey = new Float32Array(img.width * img.height)
  for (let i = 0; i < grey.length; i++) grey[i] = toGrey(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
  return grey
}

/** How see-through each pixel should be, after dividing out the paper's light. */
function inkAlpha(grey: Float32Array, light: Float32Array): Uint8Array {
  let brightest = 0
  for (let i = 0; i < light.length; i++) if (light[i] > brightest) brightest = light[i]
  const alpha = new Uint8Array(grey.length)
  for (let i = 0; i < grey.length; i++) {
    if (light[i] < brightest * OFF_PAPER) { alpha[i] = 255; continue }
    const k = (CLEAR - grey[i] / light[i]) / (CLEAR - SOLID)
    alpha[i] = Math.round(Math.max(0, Math.min(1, k)) * 255)
  }
  return alpha
}

/**
 * Remove the paper from a photo of a signature: paper (even in shadow) becomes
 * see-through, ink becomes near-black with soft edges, and dark patches that
 * are not pen lines (a hand, the table past the paper's edge) are dropped.
 */
export function extractInk(img: InkImage): InkImage {
  const { width, height } = img
  const longSide = Math.max(width, height)
  const grey = greyOf(img)
  const r = Math.max(4, Math.round(longSide / 50))
  const alpha = inkAlpha(grey, paperLight(grey, width, height, r))
  clearShadowedPaper(alpha, grey, width, height, r)
  dropNonInk(alpha, width, height, Math.max(4, Math.round(longSide / 120)))
  const out = new Uint8ClampedArray(img.data.length)
  for (let i = 0; i < alpha.length; i++) {
    if (!alpha[i]) continue
    out[i * 4] = INK[0]; out[i * 4 + 1] = INK[1]; out[i * 4 + 2] = INK[2]; out[i * 4 + 3] = alpha[i]
  }
  return { data: out, width, height }
}

function inkBounds(img: InkImage): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (img.data[(y * img.width + x) * 4 + 3] === 0) continue
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  return x1 < 0 ? null : { x0, y0, x1, y1 }
}

/** Crop to the ink plus `pad` pixels on each side (kept inside the picture). Null if no ink. */
export function trimToInk(img: InkImage, pad: number): InkImage | null {
  const b = inkBounds(img)
  if (!b) return null
  const left = Math.max(0, b.x0 - pad)
  const top = Math.max(0, b.y0 - pad)
  const width = Math.min(img.width - 1, b.x1 + pad) - left + 1
  const height = Math.min(img.height - 1, b.y1 + pad) - top + 1
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    const start = ((top + y) * img.width + left) * 4
    data.set(img.data.subarray(start, start + width * 4), y * width * 4)
  }
  return { data, width, height }
}
