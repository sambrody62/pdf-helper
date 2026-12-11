import { describe, it, expect } from 'vitest'
import { documentsAsFacts } from './serviceInput'

describe('documentsAsFacts', () => {
  it('turns each paper into one fact named after it, with its own id', () => {
    expect(documentsAsFacts([{ title: 'Lease', text: 'Rent: $900\n' }, { title: 'Stub', text: 'Pay: $20/hr' }])).toEqual([
      { id: 'doc1', text: 'Rent: $900', source: 'Lease' },
      { id: 'doc2', text: 'Pay: $20/hr', source: 'Stub' },
    ])
  })

  it('skips papers with no words', () => {
    expect(documentsAsFacts([{ title: 'Blank', text: '  ' }])).toEqual([])
  })
})
