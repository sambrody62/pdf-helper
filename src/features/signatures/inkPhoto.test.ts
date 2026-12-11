// Fake camera photos built from plain numbers, to check the ink lifter
// copes with shadows, uneven light and things that are not paper.
import { describe, expect, it } from 'vitest'
import { extractInk, trimToInk, type InkImage } from './ink'

type Rgb = [number, number, number]
const W = 300
const H = 150
const PAPER: Rgb = [235, 233, 228]
const DARK_BLUE: Rgb = [30, 40, 120]
const LIGHT_BLUE: Rgb = [110, 150, 225]

/** Same small wobble every run, like camera noise. */
function noise(seed: number) {
  let s = seed
  return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s % 13) - 6 }
}

function photo(pixel: (x: number, y: number) => Rgb, seed = 7): InkImage {
  const wobble = noise(seed)
  const data = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const n = wobble()
      const [r, g, b] = pixel(x, y)
      data.set([r + n, g + n, b + n, 255], (y * W + x) * 4)
    }
  }
  return { data, width: W, height: H }
}

/** A wavy pen line 3 pixels thick from x0 to x1. */
const strokeY = (x: number) => 75 + 25 * Math.sin(x / 18)
const onStroke = (x: number, y: number, x0: number, x1: number) => x >= x0 && x <= x1 && Math.abs(y - strokeY(x)) <= 1.5
const nearStroke = (x: number, y: number, x0: number, x1: number) => x >= x0 - 3 && x <= x1 + 3 && Math.abs(y - strokeY(x)) <= 4

const shade = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k]
const alphaAt = (img: InkImage, x: number, y: number) => img.data[(y * img.width + x) * 4 + 3]

/** Alpha on the middle row of the stroke at each x from x0 to x1. */
function strokeAlphas(img: InkImage, x0: number, x1: number): number[] {
  const out: number[] = []
  for (let x = x0; x <= x1; x++) out.push(alphaAt(img, x, Math.round(strokeY(x))))
  return out
}

function countInkOutside(img: InkImage, keep: (x: number, y: number) => boolean): number {
  let n = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!keep(x, y) && alphaAt(img, x, y) > 0) n++
  return n
}

describe('extractInk on camera photos', () => {
  it('(a) a soft shadow across half the paper vanishes, the pen line stays', () => {
    const light = (x: number, y: number) => {
      const d = (x + y) / (W + H)
      return d < 0.5 ? 1 : 1 - 0.4 * Math.min(1, (d - 0.5) / 0.4)
    }
    const img = photo((x, y) => shade(onStroke(x, y, 20, 280) ? DARK_BLUE : PAPER, light(x, y)))
    const out = extractInk(img)
    expect(countInkOutside(out, (x, y) => nearStroke(x, y, 20, 280))).toBe(0)
    for (const a of strokeAlphas(out, 20, 280)) expect(a).toBeGreaterThan(200)
  })

  it('(b) dark background past the paper edge is dropped, and the crop hugs the signature', () => {
    const img = photo((x, y) => (x >= 240 ? [35, 30, 28] : onStroke(x, y, 40, 200) ? DARK_BLUE : PAPER))
    const out = extractInk(img)
    expect(countInkOutside(out, (x, y) => nearStroke(x, y, 40, 200))).toBe(0)
    const trimmed = trimToInk(out, 8)!
    expect(trimmed.width).toBeGreaterThanOrEqual(160)
    expect(trimmed.width).toBeLessThanOrEqual(185)
  })

  it('(c) a thin pen line that runs right to the edge is kept', () => {
    const img = photo((x, y) => (onStroke(x, y, 100, W - 1) ? DARK_BLUE : PAPER))
    const out = extractInk(img)
    for (const a of strokeAlphas(out, 100, W - 1)) expect(a).toBeGreaterThan(200)
    expect(trimToInk(out, 8)!.width).toBeGreaterThanOrEqual(W - 100)
  })

  it('(d) bright middle and dim corners: corners clear, light blue pen kept', () => {
    const light = (x: number, y: number) => {
      const dx = (x - W / 2) / (W / 2), dy = (y - H / 2) / (H / 2)
      return 1 - 0.4 * (dx * dx + dy * dy) / 2
    }
    const img = photo((x, y) => shade(onStroke(x, y, 5, 295) ? LIGHT_BLUE : PAPER, light(x, y)))
    const out = extractInk(img)
    expect(countInkOutside(out, (x, y) => nearStroke(x, y, 5, 295))).toBe(0)
    for (const a of strokeAlphas(out, 5, 295)) expect(a).toBeGreaterThan(60)
  })

  it('(e) blank paper with a shadow gives no signature', () => {
    const img = photo((x) => shade(PAPER, 1 - 0.35 * (x / W)))
    expect(trimToInk(extractInk(img), 8)).toBeNull()
  })

  it('a big solid dark patch in the middle of the paper is dropped', () => {
    const blob = (x: number, y: number) => x >= 200 && x < 260 && y >= 40 && y < 110
    const img = photo((x, y) => (blob(x, y) ? [20, 20, 20] : onStroke(x, y, 20, 180) ? DARK_BLUE : PAPER))
    const out = extractInk(img)
    expect(countInkOutside(out, (x, y) => nearStroke(x, y, 20, 180))).toBe(0)
    for (const a of strokeAlphas(out, 20, 180)) expect(a).toBeGreaterThan(200)
  })
})
