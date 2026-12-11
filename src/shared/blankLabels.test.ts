import { describe, it, expect } from 'vitest'
import { blankLabel, type Spot } from './blankLabels'
import type { Piece } from './blankText'

const word = (str: string, x1: number, x2: number, y: number, size = 10): Piece => ({ str, x1, x2, y, size })
const spot = (x1: number, x2: number, y: number, size = 10): Spot => ({ x1, x2, y, line: y - 1, size })

describe('blankLabel', () => {
  it('uses the words just left on the same line', () => {
    const words = [word('Case No.', 254, 296, 403.6)]
    expect(blankLabel(spot(298, 378, 403.8), [], words)).toBe('Case No.')
  })

  it('joins pieces of one label and drops the colon at its end', () => {
    const words = [word('Petitioner/Joint Petitioner A', 59, 156, 573.3, 8), word(':', 156, 158.3, 573.3, 8)]
    expect(blankLabel(spot(160, 239, 573.4, 8), [], words)).toBe('Petitioner/Joint Petitioner A')
  })

  it('uses only the words since the blank before it on the line, without stray commas', () => {
    const blanks = [spot(59, 175, 237.8), spot(197, 226, 237.8), spot(327, 446, 237.8)]
    const words = [word(', 20', 177, 194, 237.9), word(', affects real estate in', 229, 324, 237.9), word('county', 449, 480, 237.9)]
    expect(blankLabel(blanks[1], blanks, words)).toBe('20')
    expect(blankLabel(blanks[2], blanks, words)).toBe('affects real estate in')
  })

  it('uses the small words just under the line, court style', () => {
    const words = [word('Petitioner/Joint Petitioner A', 54, 150, 444.4, 8), word('and', 54, 70, 424)]
    expect(blankLabel(spot(54, 252, 453.7), [], words)).toBe('Petitioner/Joint Petitioner A')
  })

  it('else the words above, keeping the end of a long sentence', () => {
    const above = 'The findings of fact, conclusion of law and judgment of divorce entered in the above-entitled action on'
    const words = [word(above, 59, 508, 260.7), word('Wisconsin as follows:', 59, 154, 214.7)]
    expect(blankLabel(spot(59, 175, 237.8), [], words)).toBe('…judgment of divorce entered in the above-entitled action on')
  })

  it('is undefined when no words are near', () => {
    expect(blankLabel(spot(59, 175, 237.8), [], [word('Far', 400, 420, 100)])).toBeUndefined()
  })

  it('skips words far to the left on the same line', () => {
    expect(blankLabel(spot(400, 500, 300), [], [word('Name', 20, 45, 300)])).toBeUndefined()
  })
})
