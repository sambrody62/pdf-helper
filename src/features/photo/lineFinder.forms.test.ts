// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { findPhotoLines } from './lineFinder'

/**
 * A public blank form from eval/cases drawn as a tilted photo on a table and straightened by straightenPixels,
 * kept as its dark/light mask (1 bit a pixel, deflated): Modoc rental application page 2, Wisconsin FA-4134V page 1.
 */
function photoLines(fixture: string) {
  const { w, h, deflated } = JSON.parse(readFileSync(new URL(`./fixtures/${fixture}`, import.meta.url), 'utf8'))
  const bits = inflateSync(Buffer.from(deflated, 'base64'))
  const grey = new Uint8Array(w * h).map((_, i) => (bits[i >> 3] >> (i & 7)) & 1 ? 0 : 255)
  return findPhotoLines(grey, w, h)
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.012
const finds = (lines: ReturnType<typeof findPhotoLines>) => (x1: number, y: number) => lines.some(l => near(l.x1, x1) && near(l.y, y))

describe('findPhotoLines on a photo of a real form', () => {
  const lines = photoLines('rental-p2-mask.json')
  const at = finds(lines)

  it('finds lines that run into their labels: Address, City, State', () => {
    expect(at(0.204, 0.328)).toBe(true)
    expect(at(0.173, 0.358)).toBe(true)
    expect(at(0.43, 0.358)).toBe(true)
  })

  it('finds the people boxes\' lines, short ones too', () => {
    expect(lines.length).toBeGreaterThanOrEqual(35)
    expect(at(0.638, 0.762)).toBe(true)
  })

  it('leaves out the lines in the staff box and the box edges between the people boxes', () => {
    expect(lines.filter(l => l.x1 > 0.75 && l.y < 0.22)).toEqual([])
    expect(lines.filter(l => l.y > 0.665 && l.y < 0.705)).toEqual([])
  })
})

describe('findPhotoLines on a photo of a two-column court form', () => {
  const at = finds(photoLines('court-fa4134v-mask.json'))

  it('keeps lines that start just right of the column divider', () => {
    expect(at(0.236, 0.117)).toBe(true)
    expect(at(0.236, 0.262)).toBe(true)
    expect(at(0.233, 0.496)).toBe(true)
    expect(at(0.233, 0.512)).toBe(true)
  })
})
