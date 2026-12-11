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
    expect(blankLabel(blanks[2], blanks, words)).toBe('affects real estate in ___ county')
  })

  it('adds one or two words that end the line after the blank to the words before it', () => {
    const words = [word('STATE OF WISCONSIN, CIRCUIT COURT,', 59, 280, 700), word('COUNTY', 375, 420, 700)]
    expect(blankLabel(spot(282, 372, 700), [], words)).toBe('STATE OF WISCONSIN, CIRCUIT COURT ___ COUNTY')
    const more = [word('affects real estate in', 59, 160, 600), word('county in the State of', 262, 360, 600)]
    expect(blankLabel(spot(162, 260, 600), [], more)).toBe('affects real estate in')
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

  it('reaches a label set in its own column, like City at the start of an address block', () => {
    expect(blankLabel(spot(226.4, 391.5, 491), [], [word('City', 148.9, 166.3, 491.1)])).toBe('City')
  })

  it('stops at a wide gap, so instructions in the margin stay out', () => {
    const words = [word('address, and phone', 41.4, 110.2, 517.5, 9), word('Address', 148.9, 185.5, 516.8)]
    expect(blankLabel(spot(226.4, 558.1, 516.8), [], words)).toBe('Address')
    const keep = [word('Phone', 79.9, 108.8, 332.2), word('[Day]', 144.9, 163.5, 332.2, 8)]
    expect(blankLabel(spot(173.9, 289.8, 333.1, 8), [], keep)).toBe('Phone [Day]')
  })

  it('never reaches across a table wall or a checkbox', () => {
    const margin = [word('the current physical', 41.6, 120, 581, 9), word('problems with custody:', 144, 300, 600)]
    const wall = { x: 138, y1: 500, y2: 700 }
    expect(blankLabel(spot(144, 558, 581), [], margin, [wall])).toBe('problems with custody')
    const box = [word('child(ren)', 148.9, 190.5, 451.5), word('Other person:', 241.1, 300, 450)]
    expect(blankLabel(spot(306, 400, 450), [], box, [{ x: 228, y1: 448, y2: 458 }])).toBe('Other person')
  })

  it('uses one or two words that end the line right after the blank, like "____ COUNTY"', () => {
    const words = [word('STATE OF WISCONSIN, CIRCUIT COURT,', 144.9, 342, 711.6), word('COUNTY', 357.8, 400.1, 697.7)]
    expect(blankLabel(spot(144.9, 355, 698.6), [], words)).toBe('COUNTY')
    const sentence = [word('Signed by me on', 40, 120, 500), word('at the county jail', 260, 340, 500)]
    expect(blankLabel(spot(130, 250, 500), [], sentence.slice(1))).toBeUndefined()
    const date = [word('action on', 20, 55, 237.9), word(', 20', 177, 194, 237.9)]
    expect(blankLabel(spot(59, 175, 237.8), [], date.slice(1))).toBeUndefined()
  })

  it('follows leader dots across the gap to a line number, and leaves the dots out', () => {
    const words = [
      word('Household employment taxes', 66, 339.7, 688.1), word('. . . . . . . . . . . . . . . . .', 348, 426, 688.1),
      word('2.', 510.9, 519.4, 686.1),
    ]
    expect(blankLabel(spot(535.7, 566, 686.3), [], words)).toBe('Household employment taxes 2.')
  })

  it('takes the caption under a line even when a blank far to the right shares the caption\'s line', () => {
    const caption = word('Current Mailing Address', 172.9, 247.9, 518.8, 7)
    const blanks = [spot(172.9, 392, 529.3, 7), spot(508.8, 554.1, 520.3)]
    const words = [caption, word('IV-D KIDS Case No.', 415.5, 506, 519.4)]
    expect(blankLabel(blanks[0], blanks, words)).toBe('Current Mailing Address')
  })

  it('does not take a checkbox label set off to the side under a line as its caption', () => {
    const blank = spot(160, 560, 470)
    expect(blankLabel(blank, [blank], [word('See attached', 508, 570, 457, 10)])).toBeUndefined()
    const side = [word('See attached for additional plaintiffs.', 242, 380, 457, 9)]
    expect(blankLabel(spot(41, 338, 470), [], side)).toBeUndefined()
    expect(blankLabel(spot(311, 558, 590, 9), [], [word('Print or Type Name', 412.9, 473.5, 578, 7)])).toBe('Print or Type Name')
  })

  it('does not take words bigger than the writing on the line as its caption', () => {
    const words = [word('THIS SECTION TO BE COMPLETED BY EMPLOYER ONLY:', 60, 300, 457, 11.7)]
    expect(blankLabel(spot(60, 560, 470), [], words)).toBeUndefined()
  })

  it('does not take a sentence in the same type as the line under it as its caption', () => {
    const words = [
      word('not required because I,', 108, 510.3, 537.4, 11),
      word('medication. I acknowledge that my decisions to chaperone the field trip', 108, 500, 512, 11),
    ]
    expect(blankLabel(spot(108, 277.8, 524, 11), [], words)).toBe('not required because I')
    const same = [word('Trip Sponsor’s Signature', 70, 190, 512, 11)]
    expect(blankLabel(spot(70, 290, 524, 11), [], same)).toBe('Trip Sponsor’s Signature')
  })
})
