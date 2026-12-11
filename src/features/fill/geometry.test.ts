import { describe, it, expect } from 'vitest'
import { fitText, moveBox, resizeBox, screenToPage } from './geometry'

const box = { x: 0.2, y: 0.2, w: 0.2, h: 0.1 }

describe('moveBox', () => {
  it('moves by the given fractions', () => {
    expect(moveBox(box, 0.1, -0.05)).toEqual({ x: 0.30000000000000004, y: 0.15000000000000002, w: 0.2, h: 0.1 })
  })

  it('keeps the box on the page', () => {
    expect(moveBox(box, 5, 5)).toMatchObject({ x: 0.8, y: 0.9 })
    expect(moveBox(box, -5, -5)).toMatchObject({ x: 0, y: 0 })
  })
})

describe('resizeBox', () => {
  it('grows from the bottom-right corner', () => {
    const b = resizeBox(box, 0.1, 0.05, false)
    expect(b.w).toBeCloseTo(0.3)
    expect(b.h).toBeCloseTo(0.15)
    expect(b.x).toBe(0.2)
  })

  it('keeps the shape when asked', () => {
    const b = resizeBox(box, 0.2, 0, true)
    expect(b.w / b.h).toBeCloseTo(2)
    expect(b.w).toBeCloseTo(0.4)
  })

  it('never gets tiny or runs off the page', () => {
    const small = resizeBox(box, -1, -1, false)
    expect(small.w).toBeGreaterThan(0.005)
    expect(small.h).toBeGreaterThan(0.005)
    const big = resizeBox(box, 5, 5, true)
    expect(big.x + big.w).toBeLessThanOrEqual(1.0000001)
    expect(big.y + big.h).toBeLessThanOrEqual(1.0000001)
    expect(big.w / big.h).toBeCloseTo(2)
  })
})

describe('screenToPage', () => {
  it('undoes the page turn so drags follow the finger', () => {
    expect(screenToPage(10, 5, 0)).toEqual([10, 5])
    // Turned 90° clockwise: moving right on screen is moving up the page.
    expect(screenToPage(10, 5, 90)).toEqual([5, -10])
    expect(screenToPage(10, 5, 180)).toEqual([-10, -5])
    expect(screenToPage(10, 5, 270)).toEqual([-5, 10])
  })
})

describe('fitText', () => {
  it('makes room for each line', () => {
    expect(fitText('a\nb\nc', 0.02, 0.75).h).toBeCloseTo(3 * 0.02 * 1.4)
  })

  it('makes longer lines wider, scaled by page shape', () => {
    const short = fitText('hi', 0.02, 0.75).w
    const long = fitText('hello there friend', 0.02, 0.75).w
    expect(long).toBeGreaterThan(short)
    expect(fitText('hello', 0.02, 1.5).w).toBeCloseTo(fitText('hello', 0.02, 0.75).w / 2)
  })
})
