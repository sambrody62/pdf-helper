import { describe, it, expect } from 'vitest'
import { DATE_DRAG_TYPE, isDateDrag, todayText } from './dateTool'

describe('todayText', () => {
  it('writes the local date as MM/DD/YYYY', () => {
    expect(todayText(new Date(2026, 0, 5))).toBe('01/05/2026')
    expect(todayText(new Date(2026, 11, 31, 23, 59))).toBe('12/31/2026')
  })

  it('uses her own clock, not UTC, late at night', () => {
    const was = process.env.TZ
    process.env.TZ = 'America/New_York'
    try {
      // 11:30 pm on Dec 11 in New York is already Dec 12 in UTC.
      expect(todayText(new Date(Date.UTC(2026, 11, 12, 4, 30)))).toBe('12/11/2026')
    } finally {
      process.env.TZ = was
    }
  })
})

describe('isDateDrag', () => {
  it('is true only for the Date button being dragged', () => {
    expect(isDateDrag({ types: [DATE_DRAG_TYPE] })).toBe(true)
    expect(isDateDrag({ types: ['Files'] })).toBe(false)
    expect(isDateDrag({ types: ['text/plain'] })).toBe(false)
    expect(isDateDrag(null)).toBe(false)
  })
})
