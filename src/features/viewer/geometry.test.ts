import { describe, it, expect } from 'vitest'
import { clickToFraction, outerSize } from './geometry'

const rect = { left: 100, top: 50, width: 200, height: 400 }

describe('outerSize', () => {
  it('keeps the size for 0 and 180', () => {
    expect(outerSize({ width: 200, height: 400 }, 0)).toEqual({ width: 200, height: 400 })
    expect(outerSize({ width: 200, height: 400 }, 180)).toEqual({ width: 200, height: 400 })
  })
  it('swaps width and height for 90 and 270', () => {
    expect(outerSize({ width: 200, height: 400 }, 90)).toEqual({ width: 400, height: 200 })
    expect(outerSize({ width: 200, height: 400 }, 270)).toEqual({ width: 400, height: 200 })
  })
})

describe('clickToFraction', () => {
  it('maps a click straight through with no rotation', () => {
    expect(clickToFraction(150, 150, rect, 0)).toEqual({ x: 0.25, y: 0.25 })
  })
  it('undoes a 90° clockwise turn', () => {
    // Shown top-right corner is the unrotated top-left corner.
    const p = clickToFraction(300, 50, rect, 90)
    expect(p.x).toBeCloseTo(0)
    expect(p.y).toBeCloseTo(0)
    // Shown bottom-left (u=0,v=1) is unrotated bottom-right (1,1).
    const q = clickToFraction(100, 450, rect, 90)
    expect(q.x).toBeCloseTo(1)
    expect(q.y).toBeCloseTo(1)
  })
  it('undoes a 180° turn', () => {
    expect(clickToFraction(150, 150, rect, 180)).toEqual({ x: 0.75, y: 0.75 })
  })
  it('undoes a 270° turn', () => {
    // Shown bottom-left is the unrotated top-left corner.
    const p = clickToFraction(100, 450, rect, 270)
    expect(p.x).toBeCloseTo(0)
    expect(p.y).toBeCloseTo(0)
    const q = clickToFraction(150, 150, rect, 270) // u=.25, v=.25
    expect(q.x).toBeCloseTo(0.75)
    expect(q.y).toBeCloseTo(0.25)
  })
  it('clamps clicks just outside the page', () => {
    expect(clickToFraction(90, 40, rect, 0)).toEqual({ x: 0, y: 0 })
  })
})
