import { describe, it, expect } from 'vitest'
import type { FillField } from '../../src/shared/aiFillPrompt'
import { FILL_SYSTEM } from '../../src/shared/aiFillPrompt'
import { reviewRequest } from './review'

const fields: FillField[] = [
  { name: 'total', type: 'text', page: 1, label: 'TOTAL', readOnly: true },
  { name: 'first', type: 'text', page: 1, label: 'First name' },
  { name: 'agree', type: 'checkbox', page: 1, label: 'I agree' },
  { name: 'status', type: 'radio', page: 1, label: 'Status', options: [{ value: '1', label: 'Single' }] },
]

describe('reviewRequest', () => {
  it('sends the whole form plus the first answers by id, and asks for a full final answer', () => {
    const req = reviewRequest({ fields, details: { name: 'Jane' } }, { values: { first: 'Jan', agree: true, status: '1' }, unsure: ['first'] })
    expect(req.system.startsWith(FILL_SYSTEM)).toBe(true)
    expect(req.system).toMatch(/whole form/i)
    expect(req.user).toContain('f1 | text | p1 | - | First name')
    expect(req.user).toContain('<first_pass>\nf1: Jan\nf2: true\nf3: 1\nunsure: f1\n</first_pass>')
    const s = req.schema as { properties: { answers: { items: { properties: { id: { enum: string[] } } } } } }
    expect(s.properties.answers.items.properties.id.enum).toEqual(['f1', 'f2', 'f3'])
  })

  it('says when the first pass filled nothing', () => {
    const req = reviewRequest({ fields, details: {} }, { values: {}, unsure: [] })
    expect(req.user).toContain('<first_pass>\n(nothing filled)\nunsure: (none)\n</first_pass>')
  })
})
