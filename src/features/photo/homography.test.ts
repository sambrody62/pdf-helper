import { describe, expect, it } from 'vitest'
import { homography, pageShape, project, warp, type Quad } from './homography'

const rect = (w: number, h: number): Quad => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }]

describe('homography', () => {
  it('takes each corner to its partner', () => {
    const from: Quad = [{ x: 12, y: 30 }, { x: 410, y: 8 }, { x: 450, y: 590 }, { x: 5, y: 560 }]
    const to = rect(300, 400)
    const h = homography(from, to)!
    from.forEach((p, i) => {
      const q = project(h, p.x, p.y)
      expect(q.x).toBeCloseTo(to[i].x, 6)
      expect(q.y).toBeCloseTo(to[i].y, 6)
    })
  })

  it('is a plain scale between two rectangles', () => {
    const h = homography(rect(100, 100), rect(200, 50))!
    expect(project(h, 50, 50)).toEqual({ x: expect.closeTo(100, 6), y: expect.closeTo(25, 6) })
  })

  it('gives null for corners all on one line', () => {
    const flat: Quad = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }]
    expect(homography(flat, rect(10, 10))).toBeNull()
  })
})

/** A w×h picture: grey everywhere, with one black pixel at (bx, by). */
function picture(w: number, h: number, bx: number, by: number) {
  const data = new Uint8ClampedArray(w * h * 4).fill(200)
  const i = (by * w + bx) * 4
  data[i] = data[i + 1] = data[i + 2] = 0
  return { data, width: w, height: h }
}

describe('warp', () => {
  it('copies a picture whose corners are the whole picture', () => {
    const src = picture(8, 6, 3, 2)
    const out = warp(src, rect(8, 6), 8, 6)
    expect(out[(2 * 8 + 3) * 4]).toBeLessThan(10)
    expect(out[(5 * 8 + 7) * 4]).toBe(200)
    expect(out[(5 * 8 + 7) * 4 + 3]).toBe(255)
  })

  it('flattens a tilted page so a mark lands where it belongs', () => {
    // The page's corners in the photo are a rectangle turned on its side: top left is at the bottom left.
    const src = picture(10, 10, 1, 8)
    const turned: Quad = [{ x: 0, y: 10 }, { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]
    const out = warp(src, turned, 10, 10)
    // Photo (1, 8) is 1 from the page's left side and 2 from its top.
    expect(out[(1 * 10 + 1) * 4]).toBeLessThan(10)
  })
})

describe('pageShape', () => {
  it('calls a slightly-off tall page Letter', () => {
    const quad: Quad = [{ x: 0, y: 0 }, { x: 800, y: 10 }, { x: 810, y: 1000 }, { x: 5, y: 1010 }]
    const s = pageShape(quad, 2000)
    expect(s.aspect).toBeCloseTo(8.5 / 11, 6)
    expect(s.height).toBe(1000)
    expect(s.width).toBe(Math.round(1000 * 8.5 / 11))
  })

  it('keeps an odd shape and caps the long side', () => {
    const s = pageShape(rect(1800, 1000), 900)
    expect(s.aspect).toBeCloseTo(1.8, 6)
    expect(s).toMatchObject({ width: 900, height: 500 })
  })

  it('keeps the shape between half as wide as tall and twice as wide', () => {
    expect(pageShape(rect(100, 1000), 1000).aspect).toBe(0.5)
    expect(pageShape(rect(1000, 100), 1000).aspect).toBe(2)
  })

  it('calls a wide page Letter turned on its side', () => {
    const s = pageShape(rect(1100, 850), 2000)
    expect(s.aspect).toBeCloseTo(11 / 8.5, 6)
  })
})
