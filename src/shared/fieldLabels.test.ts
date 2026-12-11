import { describe, it, expect } from 'vitest'
import { boxLabel, choiceLabels, rightLabel, type TextBit } from './fieldLabels'

describe('boxLabel from the words around a box', () => {
  const texts: TextBit[] = [
    { str: 'Full name:', x: 50, y: 705 },
    { str: 'Far away', x: 400, y: 100 },
    { str: 'Above words', x: 100, y: 730 },
  ]

  it('picks the words just left of the box on the same line, without the colon', () => {
    expect(boxLabel({ rect: [100, 700, 300, 720] }, false, texts)).toBe('Full name')
  })

  it('falls back to the words just above the box', () => {
    expect(boxLabel({ rect: [100, 700, 300, 720] }, false, texts.filter(t => t.x !== 50))).toBe('Above words')
  })

  it('puts a line number like the W-9 "2" in front and drops marks with no letters', () => {
    const marks: TextBit[] = [
      { str: 'Business name', x: 20, y: 705 },
      { str: '2', x: 88, y: 705 },
      { str: '–', x: 93, y: 705 },
    ]
    expect(boxLabel({ rect: [100, 700, 300, 720] }, false, marks)).toBe('2 Business name')
    expect(rightLabel([20, 700, 35, 715], [{ str: '.', x: 37, y: 703 }, { str: 'Yes', x: 50, y: 703 }])).toBe('Yes')
  })

  it('is undefined when nothing is close and the inside name is code', () => {
    expect(boxLabel({ rect: [100, 700, 300, 720], fieldName: 'Text7' }, false, [{ str: 'Far away', x: 400, y: 100 }])).toBeUndefined()
  })
})

describe('rightLabel', () => {
  it('picks the words just right of the box, stopping at the next box', () => {
    const texts = [{ str: 'Yes', x: 120, y: 703 }, { str: 'No', x: 180, y: 703 }]
    expect(rightLabel([100, 700, 115, 715], texts, [[100, 700, 115, 715], [160, 700, 175, 715]])).toBe('Yes')
  })
})

describe('boxLabel', () => {
  const texts: TextBit[] = [{ str: 'Name', x: 70, y: 703 }, { str: 'I agree', x: 120, y: 703 }]

  it('uses the tooltip first', () => {
    expect(boxLabel({ alternativeText: ' Your name ', rect: [100, 700, 115, 715] }, false, texts)).toBe('Your name')
  })

  it('uses the words right of a lone checkbox, else the words left of the box', () => {
    expect(boxLabel({ rect: [100, 700, 115, 715] }, true, texts)).toBe('I agree')
    expect(boxLabel({ rect: [100, 700, 115, 715] }, false, texts)).toBe('Name')
  })

  it('is undefined when there are no words near', () => {
    expect(boxLabel({ rect: [100, 700, 115, 715] }, false, [])).toBeUndefined()
  })
})

describe('choiceLabels', () => {
  it('names each button by the words right of it, else its own value', () => {
    const texts = [{ str: 'Single', x: 120, y: 703 }]
    expect(choiceLabels([
      { value: '0', rect: [100, 700, 115, 715], texts },
      { value: '1', rect: [300, 700, 315, 715], texts },
    ])).toEqual(['Single', '1'])
  })

  it('keeps names different when two buttons have the same words', () => {
    const texts = [{ str: 'Yes', x: 120, y: 703 }, { str: 'Yes', x: 320, y: 703 }]
    expect(choiceLabels([
      { value: 'A', rect: [100, 700, 115, 715], texts },
      { value: 'B', rect: [300, 700, 315, 715], texts },
    ])).toEqual(['Yes', 'Yes (B)'])
  })
})
