import { describe, expect, it } from 'vitest'
import { clearShadowedPaper, maxFilter, minFilter, paperLight } from './paper'

function slowMax(src: number[], w: number, h: number, r: number): number[] {
  const out: number[] = []
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let m = -Infinity
      for (let j = Math.max(0, y - r); j <= Math.min(h - 1, y + r); j++)
        for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) m = Math.max(m, src[j * w + i])
      out.push(m)
    }
  }
  return out
}

const values = Array.from({ length: 7 * 5 }, (_, i) => (i * 37) % 101)

describe('maxFilter', () => {
  it('matches a slow square-by-square check', () => {
    for (const r of [0, 1, 2, 4]) {
      expect(Array.from(maxFilter(new Float32Array(values), 7, 5, r))).toEqual(slowMax(values, 7, 5, r))
    }
  })
})

describe('minFilter', () => {
  it('matches a slow square-by-square check', () => {
    const flip = (a: number[]) => a.map((v) => -v)
    for (const r of [0, 1, 2]) {
      expect(Array.from(minFilter(new Float32Array(values), 7, 5, r))).toEqual(flip(slowMax(flip(values), 7, 5, r)))
    }
  })
})

describe('paperLight', () => {
  it('erases a thin dark line and keeps the paper level', () => {
    const row = [200, 200, 200, 20, 200, 200, 200]
    const out = paperLight(new Float32Array(row), 7, 1, 2)
    for (const v of out) expect(v).toBe(200)
  })

  it('keeps a sharp shadow edge sharp, so no grey line is left along it', () => {
    const row = [200, 200, 200, 200, 200, 100, 100, 100, 100, 100]
    expect(Array.from(paperLight(new Float32Array(row), 10, 1, 2))).toEqual(row)
  })
})

describe('clearShadowedPaper', () => {
  it('clears "ink" that is no darker than paper right next to it, and keeps real ink', () => {
    const grey = new Float32Array([200, 200, 40, 200, 200, 110, 110, 100, 100, 100])
    const alpha = new Uint8Array([0, 0, 255, 0, 0, 180, 180, 0, 0, 0])
    clearShadowedPaper(alpha, grey, 10, 1, 3)
    expect(Array.from(alpha)).toEqual([0, 0, 255, 0, 0, 0, 0, 0, 0, 0])
  })
})
