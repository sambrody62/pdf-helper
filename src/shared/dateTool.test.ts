import { describe, it, expect } from 'vitest'
import { DATE_DRAG_TYPE, isDateDrag, todayText } from './dateTool'

describe('todayText', () => {
  it('writes the local date as MM/DD/YYYY', () => {
    expect(todayText(new Date(2026, 0, 5))).toBe('01/05/2026')
    expect(todayText(new Date(2026, 11, 31, 23, 59))).toBe('12/31/2026')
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
