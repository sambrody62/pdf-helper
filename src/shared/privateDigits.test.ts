import { describe, it, expect } from 'vitest'
import { einText, splitDigits, taxIdText } from './privateDigits'

describe('splitDigits', () => {
  it('cuts an SSN into 3, 2 and 4 digits for three boxes', () => {
    expect(splitDigits('ssn', '123-45-6789', 3)).toEqual(['123', '45', '6789'])
    expect(splitDigits('ssn', '123 45 6789', 3)).toEqual(['123', '45', '6789'])
  })

  it('cuts an EIN into 2 and 7 digits for two boxes, typed with or without the dash', () => {
    expect(splitDigits('ein', '12-3456789', 2)).toEqual(['12', '3456789'])
    expect(splitDigits('ein', '123456789', 2)).toEqual(['12', '3456789'])
  })

  it('puts one digit in each box when there are nine boxes', () => {
    expect(splitDigits('ein', '12-3456789', 9)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9'])
  })

  it('gives nothing when the number is not 9 digits or the boxes do not fit it', () => {
    expect(splitDigits('ssn', '12345', 3)).toBeNull()
    expect(splitDigits('ssn', '123-45-6789', 2)).toBeNull()
    expect(splitDigits('ein', '12-3456789', 3)).toBeNull()
  })
})

describe('einText', () => {
  it('writes an EIN as 12-3456789, else nothing', () => {
    expect(einText('123456789')).toBe('12-3456789')
    expect(einText('12 3456789')).toBe('12-3456789')
    expect(einText('1234')).toBe('')
  })
})

describe('taxIdText', () => {
  it('writes an SSN as 123-45-6789 and an EIN as 12-3456789, else nothing', () => {
    expect(taxIdText('ssn', '123456789')).toBe('123-45-6789')
    expect(taxIdText('ein', '123456789')).toBe('12-3456789')
    expect(taxIdText('ssn', '1234')).toBe('')
  })
})
