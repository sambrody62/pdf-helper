import { describe, expect, it } from 'vitest'
import { squareDistance } from './distance'

/** Slow check: smallest square (chessboard) step count to a 0 pixel. */
function slow(mask: number[], w: number, h: number, outsideIsZero: boolean): number[] {
  return mask.map((v, i) => {
    if (!v) return 0
    const x = i % w, y = (i - x) / w
    let best = outsideIsZero ? Math.min(x + 1, y + 1, w - x, h - y) : 65535
    mask.forEach((u, j) => {
      if (u) return
      const jx = j % w, jy = (j - jx) / w
      best = Math.min(best, Math.max(Math.abs(jx - x), Math.abs(jy - y)))
    })
    return best
  })
}

describe('squareDistance', () => {
  const w = 9, h = 7
  const mask = Array.from({ length: w * h }, (_, i) => ((i * 7) % 11 === 0 ? 0 : 1))
  for (const outside of [true, false]) {
    it(`matches a slow check (outside counts as zero: ${outside})`, () => {
      expect(Array.from(squareDistance(Uint8Array.from(mask), w, h, outside))).toEqual(slow(mask, w, h, outside))
    })
  }
})
