import { describe, it, expect } from 'vitest'
import { sameAnswer, toIsoDate } from './normalize'

describe('toIsoDate', () => {
  it('reads US, ISO and written-out dates', () => {
    expect(toIsoDate('03/03/2025')).toBe('2025-03-03')
    expect(toIsoDate('3/3/25')).toBe('2025-03-03')
    expect(toIsoDate('2025-03-03')).toBe('2025-03-03')
    expect(toIsoDate('March 3, 2025')).toBe('2025-03-03')
    expect(toIsoDate('Mar. 3rd 2025')).toBe('2025-03-03')
    expect(toIsoDate('3 March 2025')).toBe('2025-03-03')
  })

  it('returns null for things that are not dates', () => {
    expect(toIsoDate('Jane')).toBeNull()
    expect(toIsoDate('13/40/2025')).toBeNull()
  })
})

describe('sameAnswer', () => {
  it('ignores case, outer and repeated spaces', () => {
    expect(sameAnswer('  Jane   Doe ', 'jane doe')).toBe(true)
    expect(sameAnswer('Jane Doe', 'John Doe')).toBe(false)
  })

  it('treats the same date in different formats as equal', () => {
    expect(sameAnswer('03/03/2025', 'March 3, 2025')).toBe(true)
    expect(sameAnswer('03/03/2025', '03/04/2025')).toBe(false)
  })

  it('compares phone numbers by digits', () => {
    expect(sameAnswer('(609) 555-1234', '609.555.1234')).toBe(true)
    expect(sameAnswer('+1 609 555 1234', '6095551234')).toBe(true)
    expect(sameAnswer('609-555-1234', '609-555-1235')).toBe(false)
  })

  it('compares money by amount', () => {
    expect(sameAnswer('$1,250.00', '1250')).toBe(true)
    expect(sameAnswer('1250.5', '$1,250.50')).toBe(true)
    expect(sameAnswer('$1,250', '125')).toBe(false)
  })

  it('compares ticks with true/false words', () => {
    expect(sameAnswer(true, 'true')).toBe(true)
    expect(sameAnswer(true, false)).toBe(false)
  })
})
