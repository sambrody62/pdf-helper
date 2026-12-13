import { describe, it, expect } from 'vitest'
import { marginTops, underTops } from './marginTop'

describe('marginTops', () => {
  it('puts each tag beside its own row when rows are far apart', () => {
    expect(marginTops([100, 300])).toEqual([100, 300])
  })

  it('keeps tags on nearby rows at least 40 px apart, top to bottom', () => {
    const tops = marginTops([210, 200, 205])
    const sorted = [...tops].sort((a, b) => a - b)
    expect(sorted).toEqual([200, 240, 280])
    expect(tops[1]).toBe(200)
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(40)
  })

  it('a tag pushed down still lets a far row keep its own place', () => {
    expect(marginTops([100, 110, 400])).toEqual([100, 140, 400])
  })
})

describe('underTops', () => {
  it('keeps a tag under its box when nothing is in the way', () => {
    expect(underTops([{ top: 100, left: 0, right: 100 }, { top: 110, left: 200, right: 300 }])).toEqual([100, 110])
  })

  it('pushes a tag down below one it would cover, in the same columns', () => {
    expect(underTops([{ top: 115, left: 50, right: 150 }, { top: 100, left: 0, right: 100 }])).toEqual([134, 100])
  })

  it('pushes down past every tag in the way', () => {
    expect(underTops([{ top: 100, left: 0, right: 100 }, { top: 105, left: 90, right: 200 }, { top: 110, left: 0, right: 300 }])).toEqual([100, 134, 168])
  })
})
