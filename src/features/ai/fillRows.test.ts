import { describe, it, expect } from 'vitest'
import { YOU_TOLD_US, type Fact } from '../../shared/factStore'
import { sourceLabel } from './fillRows'

const fact = (id: string, source: string): Fact => ({ id, docId: null, text: 'x', source, edited: false })

describe('sourceLabel', () => {
  it('names My details, her answer, or the paper a fact came from', () => {
    const facts = [fact('f1', 'Lease'), fact('f2', YOU_TOLD_US)]
    expect(sourceLabel('details', facts)).toBe('My details')
    expect(sourceLabel('answer', facts)).toBe('your answer')
    expect(sourceLabel('f1', facts)).toBe('Lease')
  })

  it('calls a fact she told us "your answer", not "You told us"', () => {
    expect(sourceLabel('f2', [fact('f2', YOU_TOLD_US)])).toBe('your answer')
  })

  it('names the form\'s instructions, or the paper and page a passage came from', () => {
    const excerpts = [{ id: 'x1', text: 't', source: 'Court order', page: 3 }, { id: 'x2', text: 't', source: 'Lease' }]
    expect(sourceLabel('instructions', [], excerpts)).toBe("the form's instructions")
    expect(sourceLabel('x1', [], excerpts)).toBe('Court order, page 3')
    expect(sourceLabel('x2', [], excerpts)).toBe('Lease')
    expect(sourceLabel('x9', [], excerpts)).toBeUndefined()
  })
})
