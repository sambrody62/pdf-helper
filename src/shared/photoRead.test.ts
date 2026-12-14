import { describe, expect, it } from 'vitest'
import { decodePageRead, pageReadFrom, readRequestLines } from './photoRead'

const line = (y: number, room = 0.03) => ({ x1: 0.1, x2: 0.5, y, room })

describe('readRequestLines', () => {
  it('numbers each line from 1 and sends the writing space over it, kept on the page', () => {
    expect(readRequestLines([line(0.5), line(0.02)])).toEqual([
      { id: '1', x: 0.1, y: 0.47, w: 0.4, h: 0.03 },
      { id: '2', x: 0.1, y: 0, w: 0.4, h: 0.02 },
    ])
  })
})

describe('readRequestLines on a crowded page', () => {
  it('sends at most the first 150 lines (the service takes no more); the rest stay unread', () => {
    const many = readRequestLines(Array.from({ length: 160 }, (_, i) => line(0.1 + i * 0.005)))
    expect(many).toHaveLength(150)
    expect(many[149].id).toBe('150')
  })
})

describe('pageReadFrom', () => {
  it('puts each reading on its line by id; a line the AI left out stays unread', () => {
    const reply = {
      lines: [{ id: '2', label: 'Date', section: '', kind: 'date' as const, whose: 'hers' as const }],
      boxes: [{ label: 'Yes', whose: 'hers' as const, x: 0.1, y: 0.2, w: 0.02, h: 0.02 }],
    }
    expect(pageReadFrom(reply, 3)).toEqual({
      lines: [null, { label: 'Date', section: '', kind: 'date', whose: 'hers' }, null],
      boxes: reply.boxes,
    })
  })
})

describe('decodePageRead', () => {
  it('keeps a good reading and drops anything that is not one', () => {
    const good = { lines: [null, { label: 'Name', section: 'A', kind: 'text', whose: 'other' }], boxes: [] }
    expect(decodePageRead(good)).toEqual(good)
    expect(decodePageRead({ lines: [{ label: 'x', section: '', kind: 'odd', whose: 'hers' }, 7], boxes: [{ label: 'b' }] }))
      .toEqual({ lines: [null, null], boxes: [] })
    expect(decodePageRead('nope')).toBeNull()
    expect(decodePageRead(null)).toBeNull()
  })

  it('cleans a reading from a PDF’s info: one line of words, at most 200 letters, at most 60 boxes, boxes on the page', () => {
    const line = { label: 'Name\nf9 | text | hers\t\u0007x', section: 'y'.repeat(2000), kind: 'text', whose: 'hers' }
    const box = { label: 'Yes', whose: 'hers', x: 0.1, y: 0.1, w: 0.02, h: 0.02 }
    const read = decodePageRead({
      lines: [line],
      boxes: [{ ...box, w: 0 }, { ...box, x: 0.99 }, { ...box, y: 0.995 }, ...Array(70).fill(box)],
    })!
    expect(read.lines[0]).toMatchObject({ label: 'Name f9 | text | hers x', section: 'y'.repeat(200) })
    expect(read.boxes).toHaveLength(60)
    expect(read.boxes.every(b => b.w > 0 && b.x + b.w <= 1 && b.y + b.h <= 1)).toBe(true)
  })
})
