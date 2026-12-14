import { describe, expect, it } from 'vitest'
import { findPhotoLines } from './lineFinder'

const W = 600, H = 780

/** A white page with dark marks drawn by `draw(fill)`; fill paints a rectangle. */
function page(draw: (fill: (x1: number, y1: number, x2: number, y2: number, v?: number) => void) => void) {
  const grey = new Uint8Array(W * H).fill(235)
  draw((x1, y1, x2, y2, v = 25) => {
    for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) grey[y * W + x] = v
  })
  return grey
}

/** A row of printed words: letters 5 px wide with 3 px gaps, `tall` high, ending at `bottom`. */
function words(fill: (x1: number, y1: number, x2: number, y2: number) => void, x1: number, x2: number, bottom: number, tall = 9) {
  for (let x = x1; x + 5 <= x2; x += 8) fill(x, bottom - tall, x + 5, bottom)
}

describe('findPhotoLines', () => {
  it('finds a long thin line with where it starts, ends and sits', () => {
    const lines = findPhotoLines(page(fill => fill(120, 400, 420, 402)), W, H)
    expect(lines).toHaveLength(1)
    expect(lines[0].x1 * W).toBeCloseTo(120, 0)
    expect(lines[0].x2 * W).toBeCloseTo(420, 0)
    expect(lines[0].y * H).toBeCloseTo(400, 0)
  })

  it('finds a line that drifts a few pixels from end to end (a page not quite straight)', () => {
    const lines = findPhotoLines(page(fill => {
      for (let k = 0; k < 4; k++) fill(100 + 80 * k, 300 + k, 180 + 80 * k, 302 + k)
    }), W, H)
    expect(lines).toHaveLength(1)
    expect(lines[0].x1 * W).toBeCloseTo(100, 0)
    expect(lines[0].x2 * W).toBeCloseTo(420, 0)
  })

  it('finds two lines on one row as two blanks, and keeps reading order', () => {
    const lines = findPhotoLines(page(fill => {
      fill(320, 500, 520, 502)
      fill(80, 500, 280, 502)
      fill(80, 200, 400, 202)
    }), W, H)
    expect(lines.map(l => Math.round(l.x1 * W))).toEqual([80, 80, 320])
  })

  it('skips printed words, short dashes, thick bars and lines across the whole page', () => {
    const lines = findPhotoLines(page(fill => {
      words(fill, 60, 400, 150)
      fill(100, 250, 125, 252)
      fill(100, 320, 400, 345)
      fill(20, 600, 580, 602)
    }), W, H)
    expect(lines).toEqual([])
  })

  it('skips the sides of a box and the lines of a table', () => {
    const lines = findPhotoLines(page(fill => {
      fill(100, 200, 400, 202); fill(100, 240, 400, 242)
      fill(100, 200, 102, 242); fill(398, 200, 400, 242)
      fill(80, 400, 500, 402); fill(80, 440, 500, 442); fill(80, 480, 500, 482)
      fill(80, 400, 82, 482); fill(290, 400, 292, 482); fill(498, 400, 500, 482)
    }), W, H)
    expect(lines).toEqual([])
  })

  it('skips a line someone already wrote on', () => {
    const lines = findPhotoLines(page(fill => {
      fill(100, 400, 400, 402)
      words(fill, 120, 260, 398, 12)
    }), W, H)
    expect(lines).toEqual([])
  })

  it('measures the clear room above each line, up to a cap', () => {
    const lines = findPhotoLines(page(fill => {
      words(fill, 100, 400, 370)
      fill(100, 400, 400, 402)
      fill(100, 650, 400, 652)
    }), W, H)
    expect(lines).toHaveLength(2)
    expect(lines[0].room * H).toBeGreaterThan(26)
    expect(lines[0].room * H).toBeLessThan(32)
    expect(lines[1].room).toBeCloseTo(0.04, 2)
  })

  it('finds lines on a grey, dim photo too', () => {
    const grey = page(fill => fill(120, 400, 420, 402, 90)).map(v => (v === 235 ? 170 : v))
    expect(findPhotoLines(grey, W, H)).toHaveLength(1)
  })
})
