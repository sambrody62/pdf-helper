import { describe, it, expect } from 'vitest'
import type { AiField } from './describeFields'
import type { Question } from './fillClient'
import { toParts } from './sections'

const fields: AiField[] = [
  { name: 'name', type: 'text', page: 1, label: 'Name', section: 'Part 1. About you' },
  { name: 'phone', type: 'text', page: 1, label: 'Phone', section: 'Part 1. About you' },
  { name: 'kid', type: 'text', page: 2, label: 'Child', section: 'Part 2. Children' },
  { name: 'note', type: 'text', page: 2, label: 'Note' },
  { name: 'early', type: 'text', page: 1, label: 'Case number' },
]

const q = (id: string, boxes: string[], section?: string): Question =>
  ({ id, text: `Q ${id}`, fields: boxes, help: '', researchable: false, ...(section ? { section } : {}) })

describe('toParts', () => {
  it('groups questions by the section of their first box, in the form\'s reading order', () => {
    const parts = toParts([q('k', ['kid']), q('p', ['phone']), q('n', ['name'])], fields)
    expect(parts.map(p => p.title)).toEqual(['Part 1. About you', 'Part 2. Children'])
    expect(parts.map(p => p.questions.map(x => x.id))).toEqual([['n', 'p'], ['k']])
  })

  it('uses the section the service gave over the box\'s own', () => {
    const parts = toParts([q('a', ['name'], 'Your home'), q('b', ['phone'])], fields)
    expect(parts.map(p => p.title)).toEqual(['Your home', 'Part 1. About you'])
  })

  it('orders by page first, and keeps questions with no section together', () => {
    const parts = toParts([q('x', ['note']), q('y', ['early']), q('z', ['kid'])], fields)
    expect(parts.map(p => p.title)).toEqual([undefined, 'Part 2. Children'])
    expect(parts[0].questions.map(x => x.id)).toEqual(['y', 'x'])
  })

  it('puts questions with no known box last, and gives one part when nothing has a section', () => {
    const parts = toParts([q('none', ['gone']), q('e', ['early'])], fields)
    expect(parts).toEqual([{ questions: [q('e', ['early']), q('none', ['gone'])] }])
    expect(toParts([], fields)).toEqual([])
  })
})
