/** Same shape as the browser's ImageData (RGBA, row by row). */
export interface InkImage {
  data: Uint8ClampedArray
  width: number
  height: number
}

/** Colour the ink is redrawn in (the app's dark text colour). */
const INK = [15, 23, 42]
/** Ink and paper closer than this are treated as a blank sheet. */
const MIN_CONTRAST = 40

const toGrey = (r: number, g: number, b: number) => Math.round(0.299 * r + 0.587 * g + 0.114 * b)

function histogram(values: ArrayLike<number>): number[] {
  const hist = new Array<number>(256).fill(0)
  for (let i = 0; i < values.length; i++) hist[values[i]]++
  return hist
}

/** Otsu's method: the grey level that best splits dark from light. Dark = value <= result. */
export function otsuThreshold(values: ArrayLike<number>): number {
  const hist = histogram(values)
  const total = values.length
  let sumAll = 0
  for (let g = 0; g < 256; g++) sumAll += g * hist[g]
  let count0 = 0, sum0 = 0, best = -1, bestT = 0
  for (let t = 0; t < 256; t++) {
    count0 += hist[t]
    sum0 += t * hist[t]
    const count1 = total - count0
    if (count0 === 0 || count1 === 0) continue
    const diff = sum0 / count0 - (sumAll - sum0) / count1
    const between = count0 * count1 * diff * diff
    if (between > best) { best = between; bestT = t }
  }
  return bestT
}

function classMeans(grey: Uint8Array, t: number): [number, number] {
  let s0 = 0, n0 = 0, s1 = 0, n1 = 0
  for (const g of grey) {
    if (g <= t) { s0 += g; n0++ } else { s1 += g; n1++ }
  }
  return [n0 ? s0 / n0 : 0, n1 ? s1 / n1 : 255]
}

/**
 * Remove the paper from a photo of a signature: paper becomes see-through,
 * ink becomes near-black, with soft edges so lines don't look jagged.
 */
export function extractInk(img: InkImage): InkImage {
  const { width, height, data } = img
  const grey = new Uint8Array(width * height)
  for (let i = 0; i < grey.length; i++) grey[i] = toGrey(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
  const [ink, paper] = classMeans(grey, otsuThreshold(grey))
  const out = new Uint8ClampedArray(data.length)
  if (paper - ink < MIN_CONTRAST) return { data: out, width, height }
  const solid = ink + (paper - ink) * 0.3
  const clear = ink + (paper - ink) * 0.7
  for (let i = 0; i < grey.length; i++) {
    const alpha = (clear - grey[i]) / (clear - solid)
    out.set([INK[0], INK[1], INK[2], Math.round(Math.max(0, Math.min(1, alpha)) * 255)], i * 4)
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
