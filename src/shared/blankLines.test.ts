import { describe, it, expect } from 'vitest'
import { blankFields, isBlankName, parseBlankName, type PageScan } from './blankLines'
import type { Piece } from './blankText'

const word = (str: string, x1: number, x2: number, y: number, size = 10): Piece => ({ str, x1, x2, y, size })

function scan(extra: Partial<PageScan>): PageScan {
  return { source: 0, words: [], runs: [], rules: [], widgets: [], width: 600, height: 800, ...extra }
}

describe('blankFields', () => {
  it('turns a typed line into a text box sitting on the line', () => {
    const [f] = blankFields(scan({ runs: [word('_____', 100, 200, 700)], words: [word('Name:', 60, 95, 700)] }))
    expect(f).toMatchObject({ type: 'text', source: 0, label: 'Name' })
    expect(f.box.x).toBeCloseTo(100 / 600)
    expect(f.box.w).toBeCloseTo(100 / 600)
    expect(f.box.y + f.box.h).toBeCloseTo(100 / 800)
    expect(f.box.h).toBeCloseTo(13 / 800)
    expect(isBlankName(f.name)).toBe(true)
    expect(parseBlankName(f.name)).toEqual({ source: 0, box: expect.objectContaining({ x: expect.closeTo(f.box.x, 4) }) })
  })

  it('puts a drawn line\'s box just above the line, sized like the words beside it', () => {
    const [f] = blankFields(scan({ rules: [{ x1: 298, x2: 378, y: 402.8 }], words: [word('Case No.', 254, 296, 403.6, 12)] }))
    expect(f.label).toBe('Case No.')
    expect(f.box.y + f.box.h).toBeCloseTo((800 - 404.8) / 800, 4)
    expect(f.box.h).toBeCloseTo((1.3 * 12) / 800, 4)
  })

  it('skips a drawn line that only underlines words', () => {
    const fields = blankFields(scan({ rules: [{ x1: 100, x2: 160, y: 698.5 }], words: [word('Important', 100, 160, 700)] }))
    expect(fields).toEqual([])
  })

  it('skips a blank under a real form box', () => {
    const fields = blankFields(scan({ runs: [word('_____', 100, 200, 700)], widgets: [[95, 698, 210, 716]] }))
    expect(fields).toEqual([])
  })

  it('lists blanks in reading order with names that stay the same, and "Blank N on page P" when no words are near', () => {
    const runs = [word('___', 300, 340, 500), word('___', 100, 140, 700), word('___', 100, 140, 500.5)]
    const fields = blankFields(scan({ source: 2, runs }))
    expect(fields.map(f => f.label)).toEqual(['Blank 1 on page 3', 'Blank 2 on page 3', 'Blank 3 on page 3'])
    expect(fields.map(f => Math.round(f.box.x * 600))).toEqual([100, 100, 300])
    expect(blankFields(scan({ source: 2, runs: [...runs].reverse() })).map(f => f.name)).toEqual(fields.map(f => f.name))
    expect(fields[0].name).toMatch(/^blank:p2:1@/)
  })
})

describe('parseBlankName', () => {
  it('reads back the page and box, and refuses other names', () => {
    expect(parseBlankName('blank:p4:2@1000,2000,3000,250')).toEqual({ source: 4, box: { x: 0.1, y: 0.2, w: 0.3, h: 0.025 } })
    expect(parseBlankName('First name')).toBeNull()
    expect(parseBlankName('blank:p1:2@1,2')).toBeNull()
  })
})
