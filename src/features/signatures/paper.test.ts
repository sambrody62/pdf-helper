import { describe, expect, it } from 'vitest'
import { boxBlur, maxFilter, paperLight } from './paper'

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

describe('boxBlur', () => {
  it('averages the square around each pixel, clipped at the edges', () => {
    const out = boxBlur(new Float32Array([1, 2, 3, 4]), 4, 1, 1)
    expect(Array.from(out)).toEqual([1.5, 2, 3, 3.5])
  })
})

describe('paperLight', () => {
  it('erases a thin dark line and keeps the paper level', () => {
    const row = [200, 200, 200, 20, 200, 200, 200]
    const out = paperLight(new Float32Array(row), 7, 1, 2)
    for (const v of out) expect(v).toBe(200)
  })
})
