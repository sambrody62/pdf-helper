import { describe, expect, it } from 'vitest'
import { guessCorners, shrinkGrey, straightenPixels } from './straighten'
import type { Img, Quad } from './homography'

/** A photo w×h: dark table, a light upright page from (px1, py1) to (px2, py2), and a dark line across the page's middle. */
function photo(w: number, h: number, [px1, py1, px2, py2]: number[]): Img {
  const data = new Uint8ClampedArray(w * h * 4)
  const lineY = Math.round((py1 + py2) / 2)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const onPage = x >= px1 && x < px2 && y >= py1 && y < py2
      const onLine = onPage && (y === lineY || y === lineY + 1) && x >= px1 + (px2 - px1) * 0.2 && x < px1 + (px2 - px1) * 0.7
      const v = onLine ? 20 : onPage ? 210 : 60
      data.set([v, v, v, 255], (y * w + x) * 4)
    }
  }
  return { data, width: w, height: h }
}

describe('shrinkGrey', () => {
  it('makes a grey copy whose long side fits, averaging the pixels it joins', () => {
    const img = photo(40, 20, [0, 0, 20, 20])
    const small = shrinkGrey(img, 10)
    expect([small.width, small.height]).toEqual([10, 5])
    expect(small.grey[0]).toBe(210)
    expect(small.grey[9]).toBe(60)
  })
})

describe('guessCorners', () => {
  it('finds the page in a big photo from a small copy, in the big photo’s pixels', () => {
    const quad = guessCorners(photo(1200, 900, [300, 100, 900, 860]))
    const want: Quad = [{ x: 300, y: 100 }, { x: 900, y: 100 }, { x: 900, y: 860 }, { x: 300, y: 860 }]
    quad.forEach((p, i) => {
      expect(Math.abs(p.x - want[i].x)).toBeLessThanOrEqual(6)
      expect(Math.abs(p.y - want[i].y)).toBeLessThanOrEqual(6)
    })
  })

  it('takes the whole photo when it finds no page', () => {
    const plain: Img = { data: new Uint8ClampedArray(100 * 80 * 4).fill(90), width: 100, height: 80 }
    expect(guessCorners(plain)).toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 80 }, { x: 0, y: 80 }])
  })
})

describe('straightenPixels', () => {
  it('cuts out the page, makes it Letter-shaped and finds its line', () => {
    const img = photo(800, 1000, [100, 50, 700, 830])
    const quad: Quad = [{ x: 100, y: 50 }, { x: 700, y: 50 }, { x: 700, y: 830 }, { x: 100, y: 830 }]
    const page = straightenPixels(img, quad, 1000)
    expect(page.aspect).toBeCloseTo(8.5 / 11, 6)
    expect([page.pixels.width, page.pixels.height]).toEqual([Math.round(780 * 8.5 / 11), 780])
    expect(page.pixels.data[0]).toBe(255)
    // Corners a hair outside the paper leave no dark strip: the edge is trimmed.
    const loose: Quad = [{ x: 98, y: 48 }, { x: 702, y: 48 }, { x: 702, y: 832 }, { x: 98, y: 832 }]
    const trimmed = straightenPixels(img, loose, 1000).pixels
    expect(trimmed.data[(Math.round(trimmed.height / 2) * trimmed.width) * 4]).toBe(255)
    expect(page.lines).toHaveLength(1)
    expect(page.lines[0].x1).toBeCloseTo(0.2, 1)
    expect(page.lines[0].y).toBeCloseTo(0.5, 1)
  })
})
