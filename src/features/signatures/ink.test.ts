import { describe, expect, it } from 'vitest'
import { extractInk, otsuThreshold, trimToInk, type InkImage } from './ink'

/** Build an opaque grey image from a grid of grey levels (rows of numbers). */
function grey(rows: number[][]): InkImage {
  const height = rows.length
  const width = rows[0].length
  const data = new Uint8ClampedArray(width * height * 4)
  rows.flat().forEach((g, i) => data.set([g, g, g, 255], i * 4))
  return { data, width, height }
}

const alphaAt = (img: InkImage, x: number, y: number) => img.data[(y * img.width + x) * 4 + 3]
const rgbAt = (img: InkImage, x: number, y: number) =>
  Array.from(img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 3))

describe('otsuThreshold', () => {
  it('splits two clear groups between them', () => {
    const t = otsuThreshold([...Array(50).fill(30), ...Array(50).fill(220)])
    expect(t).toBeGreaterThanOrEqual(30)
    expect(t).toBeLessThan(220)
  })
})

describe('extractInk', () => {
  it('makes paper see-through and ink solid near-black', () => {
    const img = grey([
      [230, 230, 230, 230],
      [230, 40, 40, 230],
      [230, 230, 230, 230],
    ])
    const out = extractInk(img)
    expect(out.width).toBe(4)
    expect(out.height).toBe(3)
    expect(alphaAt(out, 0, 0)).toBe(0)
    expect(alphaAt(out, 1, 1)).toBe(255)
    for (const c of rgbAt(out, 1, 1)) expect(c).toBeLessThan(60)
  })

  it('gives in-between pixels a soft edge, not a hard jump', () => {
    const img = grey([[240, 240, 240, 240, 20, 20, 20, 20, 120, 240, 240, 240]])
    const out = extractInk(img)
    const edge = alphaAt(out, 8, 0)
    expect(edge).toBeGreaterThan(0)
    expect(edge).toBeLessThan(255)
  })

  it('treats a plain sheet with no ink as all see-through', () => {
    const out = extractInk(grey([[200, 202, 199], [201, 200, 203]]))
    for (let i = 3; i < out.data.length; i += 4) expect(out.data[i]).toBe(0)
  })

  it('works on colour photos (blue pen on cream paper)', () => {
    const data = new Uint8ClampedArray([245, 235, 210, 255, 20, 30, 140, 255])
    const out = extractInk({ data, width: 2, height: 1 })
    expect(out.data[3]).toBe(0)
    expect(out.data[7]).toBe(255)
  })

  it('does not change the input', () => {
    const img = grey([[230, 40]])
    const before = Array.from(img.data)
    extractInk(img)
    expect(Array.from(img.data)).toEqual(before)
  })
})

describe('trimToInk', () => {
  function withInk(width: number, height: number, inked: [number, number][]): InkImage {
    const data = new Uint8ClampedArray(width * height * 4)
    for (const [x, y] of inked) data[(y * width + x) * 4 + 3] = 255
    return { data, width, height }
  }

  it('crops to the ink with padding', () => {
    const out = trimToInk(withInk(10, 10, [[4, 3], [6, 5]]), 1)!
    expect(out.width).toBe(5)
    expect(out.height).toBe(5)
    expect(alphaAt(out, 1, 1)).toBe(255)
    expect(alphaAt(out, 3, 3)).toBe(255)
  })

  it('keeps padding inside the picture', () => {
    const out = trimToInk(withInk(5, 4, [[0, 0], [4, 3]]), 10)!
    expect(out.width).toBe(5)
    expect(out.height).toBe(4)
  })

  it('returns null when there is no ink', () => {
    expect(trimToInk(withInk(4, 4, []), 2)).toBeNull()
  })
})
