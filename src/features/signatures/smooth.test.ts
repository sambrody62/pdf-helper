import { describe, expect, it } from 'vitest'
import { smoothStroke } from './smooth'

describe('smoothStroke', () => {
  it('returns nothing for an empty stroke', () => {
    expect(smoothStroke([])).toEqual({ start: null, curves: [] })
  })

  it('draws a dot as a tiny line for a single tap', () => {
    const s = smoothStroke([{ x: 5, y: 5 }])
    expect(s.start).toEqual({ x: 5, y: 5 })
    expect(s.curves).toEqual([{ cx: 5, cy: 5, x: 5.01, y: 5 }])
  })

  it('curves through midpoints using the real points as controls', () => {
    const s = smoothStroke([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }])
    expect(s.start).toEqual({ x: 0, y: 0 })
    expect(s.curves).toEqual([
      { cx: 0, cy: 0, x: 5, y: 0 },
      { cx: 10, cy: 0, x: 10, y: 5 },
      { cx: 10, cy: 10, x: 10, y: 10 },
    ])
  })
})
