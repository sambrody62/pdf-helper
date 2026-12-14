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
      fill(100, 250, 115, 252)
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

  it('finds a line that runs straight into the printed words on each side ("State____Zip")', () => {
    const lines = findPhotoLines(page(fill => {
      for (let x = 60; x < 140; x += 6) fill(x, 392, x + 4, 402)
      fill(140, 400, 400, 402)
      for (let x = 400; x < 460; x += 6) fill(x, 392, x + 4, 402)
    }), W, H)
    expect(lines).toHaveLength(1)
    expect(lines[0].x1 * W).toBeGreaterThan(132)
    expect(lines[0].x1 * W).toBeLessThan(146)
    expect(lines[0].x2 * W).toBeGreaterThan(394)
    expect(lines[0].x2 * W).toBeLessThan(408)
  })

  it('finds short lines, a few letters long ("DOB____")', () => {
    expect(findPhotoLines(page(fill => fill(300, 400, 330, 402)), W, H)).toHaveLength(1)
  })

  it('skips a box whose sides came out broken in the photo', () => {
    const lines = findPhotoLines(page(fill => {
      for (const y of [200, 300]) for (let x = 100; x < 500; x += 50) fill(x, y, x + 44, y + 2)
      fill(100, 200, 102, 302); fill(498, 200, 500, 302)
    }), W, H)
    expect(lines).toEqual([])
  })

  it('skips lines that end just short of a box side (a small office box), but keeps lines well inside a big box', () => {
    const lines = findPhotoLines(page(fill => {
      fill(380, 100, 560, 102); fill(380, 170, 560, 172); fill(380, 100, 382, 172); fill(558, 100, 560, 172)
      fill(440, 130, 549, 132); fill(450, 160, 549, 162)
      fill(40, 300, 560, 302); fill(40, 420, 560, 422); fill(40, 300, 42, 422); fill(558, 300, 560, 422)
      fill(100, 360, 400, 362)
    }), W, H)
    expect(lines.map(l => Math.round(l.y * H))).toEqual([360])
  })

  it('skips what is left of a box\'s top and bottom edges when most of them faded in the photo', () => {
    const lines = findPhotoLines(page(fill => {
      fill(60, 300, 62, 400); fill(538, 300, 540, 400)
      fill(200, 300, 260, 302); fill(380, 399, 440, 401)
      fill(150, 350, 400, 352)
    }), W, H)
    expect(lines.map(l => Math.round(l.y * H))).toEqual([350])
  })

  it('keeps a line that starts just right of a column\'s divider (two-column court forms)', () => {
    const lines = findPhotoLines(page(fill => {
      fill(150, 100, 152, 600)
      fill(160, 300, 560, 302)
    }), W, H)
    expect(lines.map(l => Math.round(l.y * H))).toEqual([300])
  })

  it('skips the joined tops of big printed capitals (a title), where the letters go on straight under the bar', () => {
    const lines = findPhotoLines(page(fill => {
      fill(200, 200, 250, 203)
      for (let x = 200; x < 250; x += 10) fill(x, 203, x + 4, 213)
    }), W, H)
    expect(lines).toEqual([])
  })

  it('skips a small box drawn with dotted sides (a tick box before a list item), but keeps lines stacked for a long answer', () => {
    const lines = findPhotoLines(page(fill => {
      fill(100, 200, 160, 202); fill(100, 222, 160, 224)
      for (let y = 202; y < 222; y += 3) { fill(100, y, 102, y + 2); fill(158, y, 160, y + 2) }
      fill(100, 400, 400, 402); fill(100, 425, 400, 427)
    }), W, H)
    expect(lines.map(l => Math.round(l.y * H))).toEqual([400, 425])
  })
})
