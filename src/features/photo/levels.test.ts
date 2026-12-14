import { describe, expect, it } from 'vitest'
import { toGrey, whiten } from './levels'

/** RGBA pixels, all grey, with the levels given. */
const rgba = (levels: number[]) => new Uint8ClampedArray(levels.flatMap(v => [v, v, v, 255]))

describe('toGrey', () => {
  it('gives each pixel’s brightness', () => {
    const data = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 255, 0, 0, 255])
    expect(Array.from(toGrey(data))).toEqual([255, 0, 54])
  })
})

describe('whiten', () => {
  it('makes dim grey paper white and keeps its ink dark', () => {
    const data = rgba([...Array(90).fill(180), ...Array(10).fill(30)])
    whiten(data)
    expect(data[0]).toBe(255)
    expect(data[99 * 4]).toBe(42)
    expect(data[3]).toBe(255)
  })

  it('leaves white paper and a picture too dark to be paper alone', () => {
    for (const v of [255, 40]) {
      const data = rgba(Array(100).fill(v))
      const before = data.slice()
      whiten(data)
      expect(data).toEqual(before)
    }
  })
})
