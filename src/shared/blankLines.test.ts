import { describe, it, expect } from 'vitest'
import { blankFields, isBlankName, parseBlankName, signLines, type PageScan } from './blankLines'
import type { Piece } from './blankText'

const word = (str: string, x1: number, x2: number, y: number, size = 10): Piece => ({ str, x1, x2, y, size })

function scan(extra: Partial<PageScan>): PageScan {
  return { source: 0, words: [], runs: [], rules: [], covered: [], width: 600, height: 800, ...extra }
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
    const fields = blankFields(scan({ runs: [word('_____', 100, 200, 700)], covered: [[95, 698, 210, 716]] }))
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
  it('splits a drawn line that has two captions under it, one box per caption', () => {
    const words = [word('Email Address', 311, 356, 530, 7), word('Telephone Number', 481.4, 541.2, 530, 7), word('Sign here.', 41, 80, 600)]
    const fields = blankFields(scan({ rules: [{ x1: 311, x2: 558.7, y: 538 }], words }))
    expect(fields.map(f => f.label)).toEqual(['Email Address', 'Telephone Number'])
    expect(fields[0].box.x * 600).toBeCloseTo(311)
    expect((fields[0].box.x + fields[0].box.w) * 600).toBeLessThan(481.4)
    expect(fields[1].box.x * 600).toBeGreaterThan(fields[0].box.x * 600 + fields[0].box.w * 600)
    expect((fields[1].box.x + fields[1].box.w) * 600).toBeCloseTo(558.7)
  })

  it('keeps a line whole when the words under it are one caption', () => {
    const words = [word('Name (First, Middle and Last)', 144.9, 236.9, 574.1, 7)]
    expect(blankFields(scan({ rules: [{ x1: 144.9, x2: 390.5, y: 582 }], words }))).toHaveLength(1)
  })

  it('does not split a line over the labels of the blanks on the next row', () => {
    const words = [word('City', 79.9, 97.3, 344.2), word('State', 296, 319.3, 344.2), word('Zip', 468.5, 482.3, 344.2)]
    const rules = [{ x1: 173.9, x2: 551.3, y: 355.1 }, { x1: 173.9, x2: 293.2, y: 343.1 }, { x1: 322, x2: 465.7, y: 343.1 }, { x1: 485, x2: 551.3, y: 343.1 }]
    expect(blankFields(scan({ rules, words })).map(f => f.label)).toEqual(['Blank 1 on page 1', 'City', 'State', 'Zip'])
  })

  it('skips a drawn line across the whole text column with a page footer under it', () => {
    const words = [
      word('FL-300 [Rev. July 1, 2025]', 36, 106.4, 64.8, 6), word('REQUEST FOR ORDER', 248.7, 359.8, 61.9),
      word('Family Code, § 2045', 482.3, 576, 65.1, 6), word('Date:', 36, 57.5, 300, 9),
    ]
    expect(blankFields(scan({ rules: [{ x1: 36.4, x2: 576.9, y: 72.2 }], words }))).toEqual([])
  })

  it('keeps a whole-column writing line with nothing under it', () => {
    const words = [word('Explain why:', 36, 90, 320), word('end of the text column', 480, 576, 400)]
    expect(blankFields(scan({ rules: [{ x1: 36, x2: 576, y: 300 }], words }))).toHaveLength(1)
  })

  it('skips a line at the very edge of the page, where nothing is printed', () => {
    expect(blankFields(scan({ rules: [{ x1: 0, x2: 55, y: 1 }], words: [word('Name', 60, 90, 400)] }))).toEqual([])
  })

  it('skips a whole-column line in the page header or footer band', () => {
    const words = [word('Please read the instructions first.', 72, 545, 300, 11), word('Page 1 of 3', 484, 544, 33.8, 8)]
    expect(blankFields(scan({ rules: [{ x1: 70.6, x2: 545.8, y: 50.9 }], words }))).toEqual([])
    expect(blankFields(scan({ rules: [{ x1: 72, x2: 545, y: 756 }], words }))).toEqual([])
  })

  it('skips a line with no room above it to write, where text sits just over it', () => {
    const words = [word('so it can be read. Attach more pages if you need more information.)', 36, 576, 474.6, 9), word('x', 36, 40, 200)]
    expect(blankFields(scan({ rules: [{ x1: 36, x2: 576, y: 467 }], words }))).toEqual([])
    const above = [word('happy to hear from you. See the instructions.', 316.8, 572.6, 348.3, 8), word('x', 36, 40, 200)]
    expect(blankFields(scan({ rules: [{ x1: 316.6, x2: 576.3, y: 340 }], words: above }))).toEqual([])
  })

  it('keeps a line with a full line of room under the words above it', () => {
    const words = [word('To:', 41.4, 55.8, 592.2), word('[Name, Address]', 128.6, 315.9, 592.2, 8), word('(Small Claims)', 451, 534, 579, 12)]
    expect(blankFields(scan({ rules: [{ x1: 41.4, x2: 338.4, y: 579.1 }], words }))).toHaveLength(1)
  })

  it('keeps one blank when two lines sit too close together to write between (a box\'s top and bottom edge)', () => {
    const words = [word('Add lines 1 and 2', 66, 200, 650), word('3.', 510.9, 519.4, 651)]
    const fields = blankFields(scan({ rules: [{ x1: 535.7, x2: 566, y: 651.7 }, { x1: 535.7, x2: 566, y: 650.4 }], words }))
    expect(fields).toHaveLength(1)
    expect(fields[0].box.y + fields[0].box.h).toBeCloseTo((800 - 652.4) / 800, 3)
  })

  it('names an unlabelled line under a labelled one by its place in the stack', () => {
    const words = [word('Plaintiff:', 41, 80, 700), word('[Name, Address]', 85, 200, 700, 8)]
    const rules = [{ x1: 41, x2: 338, y: 688 }, { x1: 41, x2: 338, y: 676 }, { x1: 41, x2: 338, y: 664 }]
    expect(blankFields(scan({ rules, words })).map(f => f.label)).toEqual([
      'Plaintiff: [Name, Address]', 'Plaintiff: [Name, Address] (line 2)', 'Plaintiff: [Name, Address] (line 3)',
    ])
  })

  it('counts a line that starts under the label of the line above as that answer\'s next line', () => {
    const words = [word('4. Other', 60, 100, 700)]
    const rules = [{ x1: 105, x2: 540, y: 698 }, { x1: 72, x2: 540, y: 684 }]
    expect(blankFields(scan({ rules, words })).map(f => f.label)).toEqual(['4. Other', '4. Other (line 2)'])
  })

  it('names short blanks joined by dashes on one line as parts of the first ("PHONE: ___-___-___")', () => {
    const words = [word('PHONE:', 40, 75, 700), word('-', 122, 126, 700), word('-', 170, 174, 700)]
    const rules = [{ x1: 80, x2: 120, y: 698 }, { x1: 128, x2: 168, y: 698 }, { x1: 176, x2: 216, y: 698 }]
    expect(blankFields(scan({ rules, words })).map(f => f.label)).toEqual(['PHONE', 'PHONE (part 2)', 'PHONE (part 3)'])
  })

  it('passes the walls on, so a label never comes from the next table cell', () => {
    const words = [word('the current physical', 41.6, 120, 581, 9)]
    const fields = blankFields(scan({ rules: [{ x1: 144, x2: 558, y: 579 }], words, walls: [{ x: 138, y1: 500, y2: 700 }] }))
    expect(fields[0].label).toBe('Blank 1 on page 1')
  })
})

describe('signature lines', () => {
  it('skips a line for signing, by its own words or the caption under it, and keeps the date beside it', () => {
    const words = [
      word('(SIGNATURE OF DECLARANT)', 330, 450, 588, 7), word('Date', 60, 80, 600),
      word('Signature of Applicant', 60, 160, 488, 9), word('Printed Name of Applicant', 260, 380, 488, 9),
      word("Employee's signature:", 60, 150, 400),
    ]
    const rules = [
      { x1: 85, x2: 200, y: 598 }, { x1: 320, x2: 560, y: 598 },
      { x1: 60, x2: 220, y: 498 }, { x1: 260, x2: 440, y: 498 }, { x1: 155, x2: 400, y: 398 },
    ]
    const fields = blankFields(scan({ rules, words }))
    expect(fields.map(f => f.label)).toEqual(['Date', 'Printed Name of Applicant'])
    expect(fields.map(f => f.name.split('@')[0])).toEqual(['blank:p0:1', 'blank:p0:4'])
  })

  it('keeps the lines for signing apart, each with its words, page and spot, named so they never mix with blanks', () => {
    const words = [word('(SIGNATURE OF DECLARANT)', 330, 450, 588, 7), word('Date', 60, 80, 600), word("Employee's signature:", 60, 150, 400)]
    const rules = [{ x1: 85, x2: 200, y: 598 }, { x1: 320, x2: 560, y: 598 }, { x1: 155, x2: 400, y: 398 }]
    const lines = signLines(scan({ source: 2, rules, words }))
    expect(lines.map(l => [l.name, l.label, l.source])).toEqual([
      ['sign:p2:2', '(SIGNATURE OF DECLARANT)', 2], ['sign:p2:3', "Employee's signature", 2],
    ])
    expect(lines[0].box.x).toBeCloseTo(320 / 600)
    expect(lines[0].box.w).toBeCloseTo(240 / 600)
    expect(isBlankName(lines[0].name)).toBe(false)
  })
})

describe('sections of blank lines', () => {
  it('tells two address blocks apart by the caption above each block', () => {
    const block = (y: number) => [word('Name', 60, 85, y), word('Address', 60, 95, y - 16), word('City', 60, 80, y - 32), word('State', 410, 435, y - 32)]
    const words = [
      word('the current physical', 5, 45, 716, 9), word('Party requesting mediation:', 55, 180, 716), ...block(700),
      word('Other Party(ies):', 55, 130, 596), ...block(580),
    ]
    const rows = (y: number) => [{ x1: 110, x2: 500, y }, { x1: 110, x2: 500, y: y - 16 }, { x1: 110, x2: 400, y: y - 32 }, { x1: 440, x2: 500, y: y - 32 }]
    const fields = blankFields(scan({ rules: [...rows(699), ...rows(579)], words, walls: [{ x: 50, y1: 500, y2: 750 }] }))
    const one = ['Party requesting mediation', 'Other Party(ies)'].flatMap(s => ['Name', 'Address', 'City', 'State'].map(l => [l, s]))
    expect(fields.map(f => [f.label, f.section])).toEqual(one)
  })

  it('does not take the caption under the blank above, a choice\'s words or a title off to the right as a section', () => {
    const words = [
      word('Print or Type Name', 300, 380, 588, 7), word('Address', 250, 290, 570),
      word('does exist.', 60, 110, 500), word('Type of Case:', 60, 120, 484),
      word('Abridgement of Title', 330, 450, 420, 12), word('Petitioner A', 60, 110, 380, 8),
      word('Signature', 60, 100, 300), word('Name Printed or Typed:', 60, 160, 284),
    ]
    const rules = [
      { x1: 300, x2: 500, y: 598 }, { x1: 300, x2: 500, y: 569 }, { x1: 130, x2: 400, y: 483 }, { x1: 60, x2: 340, y: 390 },
      { x1: 165, x2: 400, y: 283 },
    ]
    expect(blankFields(scan({ rules, words })).map(f => f.section)).toEqual([undefined, undefined, undefined, undefined, undefined])
  })

  it('leaves the section out when the words above are its own label or a long sentence', () => {
    const words = [
      word('I ask the court to help with these problems with custody and/or physical placement:', 60, 500, 700),
      word('Name', 60, 85, 500), word('and', 60, 75, 516),
    ]
    const rules = [{ x1: 60, x2: 500, y: 680 }, { x1: 110, x2: 500, y: 499 }]
    expect(blankFields(scan({ rules, words })).map(f => f.section)).toEqual([undefined, undefined])
  })
})

describe('parseBlankName', () => {
  it('reads back the page and box, and refuses other names', () => {
    expect(parseBlankName('blank:p4:2@1000,2000,3000,250')).toEqual({ source: 4, box: { x: 0.1, y: 0.2, w: 0.3, h: 0.025 } })
    expect(parseBlankName('First name')).toBeNull()
    expect(parseBlankName('blank:p1:2@1,2')).toBeNull()
  })
})
