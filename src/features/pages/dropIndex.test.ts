import { describe, it, expect } from 'vitest'
import { dropIndex, isRightHalf } from './dropIndex'

describe('dropIndex', () => {
  it('dropping before a later page lands just above it', () => {
    // [A B C D]: drag A (0) onto top half of C (2) → [B A C D], A at 1
    expect(dropIndex(0, 2, false)).toBe(1)
  })

  it('dropping after a later page lands just below it', () => {
    // [A B C D]: drag A onto bottom half of C → [B C A D], A at 2
    expect(dropIndex(0, 2, true)).toBe(2)
  })

  it('dropping before an earlier page lands at its spot', () => {
    // [A B C D]: drag D (3) onto top half of B (1) → [A D B C], D at 1
    expect(dropIndex(3, 1, false)).toBe(1)
  })

  it('dropping after an earlier page lands just below it', () => {
    // [A B C D]: drag D onto bottom half of A → [A D B C], D at 1
    expect(dropIndex(3, 0, true)).toBe(1)
  })

  it('dropping on itself keeps its spot', () => {
    expect(dropIndex(2, 2, false)).toBe(2)
    expect(dropIndex(2, 2, true)).toBe(2)
  })
})

describe('isRightHalf', () => {
  it('tells whether the pointer is right of the middle of a tile', () => {
    expect(isRightHalf(160, { left: 100, width: 100 })).toBe(true)
    expect(isRightHalf(140, { left: 100, width: 100 })).toBe(false)
  })
})
