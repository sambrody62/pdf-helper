import { describe, it, expect } from 'vitest'
import { sourceLine, statusLine } from './fieldStatus'

describe('sourceLine', () => {
  it('says where an answer came from in plain words', () => {
    expect(sourceLine({ kind: 'details' })).toBe('From your details')
    expect(sourceLine({ kind: 'instructions' })).toBe("From the form’s instructions")
    expect(sourceLine({ kind: 'instructions', page: 2 })).toBe("From the form’s instructions, page 2")
    expect(sourceLine({ kind: 'note' })).toBe('From your note')
    expect(sourceLine({ kind: 'answer' })).toBe('You told us this')
    expect(sourceLine({ kind: 'paper', title: 'Court judgment', page: 3 })).toBe('From Court judgment, page 3')
    expect(sourceLine({ kind: 'paper', title: "Driver's license" })).toBe("From Driver's license")
    expect(sourceLine({ kind: 'guess' })).toBe('Our best guess')
  })
})

describe('statusLine', () => {
  it('names a typed box, a filled box by its source, and nothing for a pending one', () => {
    expect(statusLine({ kind: 'typed' })).toBe('You typed this')
    expect(statusLine({ kind: 'filled', source: { kind: 'details' } })).toBe('From your details')
    expect(statusLine({ kind: 'review', value: 'x', source: { kind: 'details' } })).toBe('From your details')
    expect(statusLine(undefined)).toBeUndefined()
  })
})
