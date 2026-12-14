import { describe, expect, it } from 'vitest'
import { markLines } from './markLines'

function blank(width: number, height: number) {
  return { data: new Uint8ClampedArray(width * height * 4).fill(255), width, height }
}

const isRed = (img: ReturnType<typeof blank>, x: number, y: number) => {
  const i = (y * img.width + x) * 4
  return img.data[i] > 150 && img.data[i + 1] < 80 && img.data[i + 2] < 80
}

function redBounds(img: ReturnType<typeof blank>) {
  let x1 = Infinity, x2 = -1, y1 = Infinity, y2 = -1
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    if (!isRed(img, x, y)) continue
    x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y)
  }
  return { x1, x2, y1, y2 }
}

describe('markLines', () => {
  it('writes each line’s number in red over the middle of the line, inside its clear room', () => {
    const img = blank(400, 400)
    markLines(img, [{ id: '7', x: 0.25, y: 0.4, w: 0.5, h: 0.05 }])
    const b = redBounds(img)
    // The line runs 100..300 across; its room is 160..180 down.
    expect((b.x1 + b.x2) / 2).toBeGreaterThan(190)
    expect((b.x1 + b.x2) / 2).toBeLessThan(210)
    expect(b.y1).toBeGreaterThanOrEqual(160)
    expect(b.y2).toBeLessThan(180)
  })

  it('draws two-digit numbers wider than one-digit ones, and leaves the rest of the page alone', () => {
    const one = blank(400, 400)
    const two = blank(400, 400)
    markLines(one, [{ id: '1', x: 0.25, y: 0.4, w: 0.5, h: 0.05 }])
    markLines(two, [{ id: '12', x: 0.25, y: 0.4, w: 0.5, h: 0.05 }])
    expect(redBounds(two).x2 - redBounds(two).x1).toBeGreaterThan(redBounds(one).x2 - redBounds(one).x1)
    expect(isRed(two, 5, 5)).toBe(false)
  })

  it('works on pixels with three channels, and skips ids that are not numbers', () => {
    const rgb = { data: new Uint8Array(100 * 100 * 3).fill(255), width: 100, height: 100 }
    markLines(rgb, [{ id: '3', x: 0.1, y: 0.4, w: 0.8, h: 0.1 }, { id: 'x', x: 0.1, y: 0.8, w: 0.8, h: 0.1 }], 3)
    const reds = [...Array(100 * 100).keys()].filter(i => rgb.data[i * 3] > 150 && rgb.data[i * 3 + 1] < 80)
    expect(reds.length).toBeGreaterThan(0)
    expect(reds.every(i => Math.floor(i / 100) < 50)).toBe(true)
  })
})
