// Hard cases for the ink lifter, at the real crop size (about 1200 wide).
import { describe, expect, it } from 'vitest'
import { extractInk, trimToInk, type InkImage } from './ink'
import {
  BACKGROUND, DARK_BLUE, PAPER, alphaAt, cursive, keptShare, newMask, penBox, photo, shade, stamp,
  strayInk, wobble, type Mask, type Rgb,
} from './photo.testutil'

const W = 1200
const H = 525
const PAD = 8

/** Pen kept, nothing else left over, and the crop hugs the pen. */
function expectClean(out: InkImage, m: Mask, minAlpha = 200, share = 0.95): void {
  expect(keptShare(out, m, minAlpha)).toBeGreaterThanOrEqual(share)
  expect(strayInk(out, m, 4)).toBeLessThanOrEqual(20)
  const box = penBox(m), crop = trimToInk(out, PAD)!
  expect(crop.width).toBeLessThanOrEqual(box.x1 - box.x0 + 1 + 2 * PAD + 4)
  expect(crop.height).toBeLessThanOrEqual(box.y1 - box.y0 + 1 + 2 * PAD + 4)
}

function signature(r = 1.5, x0 = 150, x1 = 1050, w = W, h = H): Mask {
  const m = newMask(w, h)
  cursive(m, x0, x1, h / 2, 60, r)
  return m
}

const onPen = (m: Mask, ink: Rgb = DARK_BLUE) => (x: number, y: number, paper: Rgb) =>
  (m.bits[y * m.w + x] ? ink : paper)

describe('extractInk attacks', () => {
  it('a sharp hand shadow across the signature leaves no grey edge and keeps the pen', () => {
    const m = signature(), pen = onPen(m)
    const inShadow = (x: number, y: number) => x > 550 && y > 120 + (x - 550) * 0.3
    const out = extractInk(photo(W, H, (x, y) => shade(pen(x, y, PAPER), inShadow(x, y) ? 0.55 : 1)))
    expectClean(out, m)
  })

  it('a pencil signature half in a sharp shadow keeps both halves', () => {
    const m = signature(1), pen = onPen(m, [165, 165, 165])
    const out = extractInk(photo(W, H, (x, y) => shade(pen(x, y, PAPER), x > 600 ? 0.7 : 1)))
    expectClean(out, m, 1, 0.9)
  })

  it('JPEG-like blocky noise makes no specks', () => {
    const m = signature(), pen = onPen(m)
    const block = wobble(3, 10), offs = new Int8Array(Math.ceil(W / 8) * Math.ceil(H / 8)).map(() => block())
    const out = extractInk(photo(W, H, (x, y) => {
      const k = offs[(y >> 3) * Math.ceil(W / 8) + (x >> 3)]
      return pen(x, y, [PAPER[0] + k, PAPER[1] + k, PAPER[2] + k])
    }, 12))
    expectClean(out, m)
  })

  it('a thin faint pencil line is kept (lighter, but whole)', () => {
    const m = signature(1), pen = onPen(m, [165, 165, 165])
    const out = extractInk(photo(W, H, (x, y) => pen(x, y, PAPER)))
    expectClean(out, m, 1, 0.9)
  })

  it('a thick marker signature with loops is kept', () => {
    const m = newMask(W, H), pen = onPen(m, [20, 20, 20])
    cursive(m, 150, 1050, H / 2, 80, 7)
    const out = extractInk(photo(W, H, (x, y) => pen(x, y, PAPER)))
    expectClean(out, m)
  })

  it('the dot over an i and a separate underline survive', () => {
    const m = signature(), pen = onPen(m)
    stamp(m, 500, 150, 500, 150, 4)
    stamp(m, 120, 380, 1080, 372, 1.5)
    const out = extractInk(photo(W, H, (x, y) => pen(x, y, PAPER)))
    expectClean(out, m)
    expect(alphaAt(out, 500, 150)).toBeGreaterThan(200)
    expect(alphaAt(out, 600, 377)).toBeGreaterThan(200)
  })

  it('dark background on two edges is dropped', () => {
    const m = signature(1.5, 150, 950), pen = onPen(m)
    const out = extractInk(photo(W, H, (x, y) => (x > 1080 || y > 440 ? BACKGROUND : pen(x, y, PAPER))))
    expectClean(out, m)
  })

  it('a tilted page leaves dark wedges in two corners that are dropped', () => {
    const m = signature(), pen = onPen(m)
    const off = (x: number, y: number) => y < (x - 850) * 0.25 || H - 1 - y < (300 - x) * 0.25
    const out = extractInk(photo(W, H, (x, y) => (off(x, y) ? BACKGROUND : pen(x, y, PAPER))))
    expectClean(out, m)
  })

  it('a thin dark sliver along a whole edge is dropped', () => {
    const m = signature(), pen = onPen(m)
    const out = extractInk(photo(W, H, (x, y) => (y < 1 + x * 0.007 ? BACKGROUND : pen(x, y, PAPER))))
    expectClean(out, m)
  })

  it('a very small signature in a big box is found', () => {
    const w = 1200, h = 900, m = newMask(w, h), pen = onPen(m)
    cursive(m, 540, 660, 450, 12, 1)
    const out = extractInk(photo(w, h, (x, y) => shade(pen(x, y, PAPER), 1 - 0.3 * (x / w))))
    expectClean(out, m, 120, 0.9)
  })

  it('a signature that runs into the background keeps its pen and loses the background', () => {
    const m = signature(1.5, 150, 1005), pen = onPen(m)
    const out = extractInk(photo(W, H, (x, y) => (x >= 1000 ? BACKGROUND : pen(x, y, PAPER))))
    const paperPart = newMask(W, H)
    for (let i = 0; i < m.bits.length; i++) if (m.bits[i] && i % W < 985) paperPart.bits[i] = 1
    expect(keptShare(out, paperPart, 200)).toBeGreaterThanOrEqual(0.95)
    expect(trimToInk(out, PAD)!.width).toBeLessThanOrEqual(1000 - penBox(m).x0 + 2 * PAD)
  })

  // A stopwatch is meaningless while ~80 test files run at once (it measured 1.4 s on GitHub
  // and 2.2 s on a Mac for an ~80 ms job), so it runs only on its own: `npm run test:perf`.
  const perfRun = Boolean((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.PERF)
  it.runIf(perfRun)('a 1200x900 photo with everything in it is quick', () => {
    const w = 1200, h = 900, m = newMask(w, h), pen = onPen(m)
    cursive(m, 150, 1000, 450, 80, 2)
    const img = photo(w, h, (x, y) => (x > 1100 || y < 1 + x * 0.007 ? BACKGROUND : shade(pen(x, y, PAPER), x > 600 && y > 500 ? 0.6 : 1)))
    let ms = Infinity
    for (let run = 0; run < 3; run++) {
      const start = performance.now()
      trimToInk(extractInk(img), PAD)
      ms = Math.min(ms, performance.now() - start)
    }
    expect(ms).toBeLessThan(250)
  })
})
