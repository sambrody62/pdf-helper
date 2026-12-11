// Builds fake camera photos at real crop sizes (about 1200 wide) for the
// ink lifter tests, plus ways to measure what came out.
import type { InkImage } from './ink'
import { maxFilter } from './paper'

export type Rgb = [number, number, number]
export const PAPER: Rgb = [235, 233, 228]
export const DARK_BLUE: Rgb = [30, 40, 120]
export const BACKGROUND: Rgb = [40, 34, 30]

/** A yes/no picture the same size as the photo (1 = pen). */
export interface Mask { bits: Uint8Array; w: number; h: number }

export const newMask = (w: number, h: number): Mask => ({ bits: new Uint8Array(w * h), w, h })

/** Round pen tip of radius r dragged from (x0,y0) to (x1,y1). */
export function stamp(m: Mask, x0: number, y0: number, x1: number, y1: number, r: number): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
  const ri = Math.ceil(r)
  for (let s = 0; s <= steps; s++) {
    const cx = x0 + ((x1 - x0) * s) / steps, cy = y0 + ((y1 - y0) * s) / steps
    for (let dy = -ri; dy <= ri; dy++) {
      for (let dx = -ri; dx <= ri; dx++) {
        const x = Math.round(cx + dx), y = Math.round(cy + dy)
        if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) m.bits[y * m.w + x] = 1
      }
    }
  }
}

/** Draw a curve given as t (0..1) -> point, in many short pen strokes. */
export function curve(m: Mask, at: (t: number) => [number, number], r: number, steps = 600): void {
  let [px, py] = at(0)
  for (let s = 1; s <= steps; s++) {
    const [x, y] = at(s / steps)
    stamp(m, px, py, x, y, r)
    px = x; py = y
  }
}

/** Looping cursive line: crosses itself, like joined-up writing. */
export function cursive(m: Mask, x0: number, x1: number, cy: number, size: number, r: number): void {
  curve(m, (t) => [x0 + (x1 - x0) * t + size * 0.5 * Math.cos(2 * Math.PI * 7 * t), cy + size * Math.sin(2 * Math.PI * 7 * t)], r, 3000)
}

/** Same small wobble every run, like camera noise (+-amp). */
export function wobble(seed: number, amp: number) {
  let s = seed
  return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s % (2 * amp + 1)) - amp }
}

export function photo(w: number, h: number, pixel: (x: number, y: number) => Rgb, noise = 6, seed = 7): InkImage {
  const n = wobble(seed, noise)
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = n(), [r, g, b] = pixel(x, y)
      data.set([r + k, g + k, b + k, 255], (y * w + x) * 4)
    }
  }
  return { data, width: w, height: h }
}

export const shade = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k]
export const alphaAt = (img: InkImage, x: number, y: number) => img.data[(y * img.width + x) * 4 + 3]

/** Share of pen pixels whose alpha is at least `min`. */
export function keptShare(img: InkImage, m: Mask, min: number): number {
  let pen = 0, kept = 0
  for (let i = 0; i < m.bits.length; i++) {
    if (!m.bits[i]) continue
    pen++
    if (img.data[i * 4 + 3] >= min) kept++
  }
  return kept / pen
}

/** Ink pixels further than `margin` from any pen pixel. */
export function strayInk(img: InkImage, m: Mask, margin: number): number {
  const near = maxFilter(Float32Array.from(m.bits), m.w, m.h, margin)
  let n = 0
  for (let i = 0; i < near.length; i++) if (!near[i] && img.data[i * 4 + 3] > 0) n++
  return n
}

/** Box around every pen pixel. */
export function penBox(m: Mask): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = m.w, y0 = m.h, x1 = -1, y1 = -1
  for (let i = 0; i < m.bits.length; i++) {
    if (!m.bits[i]) continue
    const x = i % m.w, y = (i - x) / m.w
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
  }
  return { x0, y0, x1, y1 }
}
