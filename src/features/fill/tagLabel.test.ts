import { describe, it, expect } from 'vitest'
import { isPart, laterText, partBase } from './tagLabel'

describe('tag labels', () => {
  it('drops a line number, "(optional)" and "(part N)" from a Later pill', () => {
    expect(laterText('7 List account number(s) here (optional)')).toBe('List account number(s) here')
    expect(laterText('Social security number (part 2)')).toBe('Social security number')
    expect(laterText('3a. Federal tax classification')).toBe('Federal tax classification')
    expect(laterText('Notes')).toBe('Notes')
    expect(laterText('7')).toBe('7')
  })

  it('knows the parts of one box', () => {
    expect(partBase('SSN (part 3)')).toBe('SSN')
    expect(isPart('SSN (part 3)')).toBe(true)
    expect(isPart('SSN')).toBe(false)
  })
})
