import { describe, expect, it } from 'vitest'
import { GUIDE } from './guide'

describe('GUIDE', () => {
  it('covers most of the camera picture and stays inside it', () => {
    expect(GUIDE.w).toBeGreaterThanOrEqual(0.88)
    expect(GUIDE.h).toBeGreaterThanOrEqual(0.65)
    expect(GUIDE.h).toBeLessThanOrEqual(0.75)
    expect(GUIDE.x + GUIDE.w).toBeLessThanOrEqual(1)
    expect(GUIDE.y + GUIDE.h).toBeLessThanOrEqual(1)
  })
})
