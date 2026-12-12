import { describe, it, expect } from 'vitest'
import type { FillField } from './aiFillPrompt'
import { readServiceAnswer } from './aiServiceAnswer'

const fields: FillField[] = [
  { name: 'total', type: 'text', page: 1, readOnly: true },
  { name: 'case', type: 'text', page: 1 },
  { name: 'ssn', type: 'text', page: 1 },
  { name: 'county', type: 'text', page: 1 },
  { name: 'agree', type: 'checkbox', page: 1 },
]
const facts = [{ id: 'doc1-3', text: 'Case number: 1', source: 'Notice' }]

describe('readServiceAnswer', () => {
  it('maps values, sources and unsure boxes back to box names and fact ids', () => {
    const out = readServiceAnswer({
      answers: [
        { id: 'f1', value: '2025FA1', source: 'k1' },
        { id: 'f2', value: '[SSN]', source: 'details' },
        { id: 'f3', value: 'Mercer', source: 'answer' },
        { id: 'f4', value: 'maybe', source: 'k1' },
      ],
      unsure: ['f3'],
      questions: [],
    }, fields, facts)
    expect(out.values).toEqual({ case: '2025FA1', ssn: '[SSN]', county: 'Mercer' })
    expect(out.sources).toEqual({ case: 'doc1-3', ssn: 'details', county: 'answer' })
    expect(out.unsure).toEqual(['county'])
  })

  it('drops a source that names no known fact', () => {
    const out = readServiceAnswer({ answers: [{ id: 'f1', value: 'x', source: 'k9' }], unsure: [], questions: [] }, fields, facts)
    expect(out.values).toEqual({ case: 'x' })
    expect(out.sources).toEqual({})
  })

  it('reads at most five questions, numbers them and maps their boxes', () => {
    const q = (n: number) => ({ text: `Question ${n}?`, boxes: ['f3', 'f9'], help: 'Look on the notice.', researchable: n === 1 })
    const out = readServiceAnswer({ answers: [], unsure: [], questions: [1, 2, 3, 4, 5, 6].map(q) }, fields, facts)
    expect(out.questions).toHaveLength(5)
    expect(out.questions[0]).toEqual({ id: 'q1', text: 'Question 1?', fields: ['county'], help: 'Look on the notice.', researchable: true })
    expect(out.questions[1].researchable).toBe(false)
  })

  it('keeps a lookup question\'s public search words, only when it can be looked up', () => {
    const qs = [
      { text: 'Which county is your house in?', boxes: ['f3'], help: '', researchable: true, search: ' Which county is Sun Prairie, Wisconsin in? ' },
      { text: 'What is your case number?', boxes: ['f3'], help: '', researchable: false, search: 'case 2025FA001234' },
    ]
    const out = readServiceAnswer({ answers: [], unsure: [], questions: qs }, fields, facts)
    expect(out.questions[0].search).toBe('Which county is Sun Prairie, Wisconsin in?')
    expect(out.questions[1].search).toBeUndefined()
  })

  it('keeps the plain choices of a choice question: trimmed, no repeats, at most 8, only when there are two or more', () => {
    const many = Array.from({ length: 10 }, (_, i) => `Pick ${i}`)
    const qs = [
      { text: 'Which one fits you?', boxes: ['f4'], help: '', researchable: false, search: '', choices: [' Individual ', 'LLC', 'LLC', '', 7] },
      { text: 'Which side are you on?', boxes: ['f4'], help: '', researchable: false, search: '', choices: many },
      { text: 'Only one?', boxes: ['f4'], help: '', researchable: false, search: '', choices: ['Yes'] },
      { text: 'No list?', boxes: ['f4'], help: '', researchable: false, search: '', choices: 'Yes' },
    ]
    const out = readServiceAnswer({ answers: [], unsure: [], questions: qs }, fields, facts)
    expect(out.questions[0].choices).toEqual(['Individual', 'LLC'])
    expect(out.questions[1].choices).toEqual(many.slice(0, 8))
    expect(out.questions[2]).not.toHaveProperty('choices')
    expect(out.questions[3]).not.toHaveProperty('choices')
  })

  it('skips questions with no words', () => {
    const out = readServiceAnswer({ answers: [], unsure: [], questions: [{ text: ' ', boxes: [], help: '', researchable: false }] }, fields, facts)
    expect(out.questions).toEqual([])
  })

  it('returns an empty result for the wrong shape', () => {
    expect(readServiceAnswer('nope', fields, facts)).toEqual({ values: {}, sources: {}, unsure: [], questions: [] })
  })
})

describe('readServiceAnswer with instructions, excerpts and sections', () => {
  const excerpts = [{ id: 'order-p3-1', text: 'Father pays $400.', source: 'Court order', page: 3 }]

  it('maps the instructions source and excerpt ids back to the client', () => {
    const out = readServiceAnswer({
      answers: [
        { id: 'f1', value: '2025FA1', source: 'instructions' },
        { id: 'f3', value: '400', source: 'e1' },
        { id: 'f4', value: 'x', source: 'e2' },
      ],
      unsure: [],
      questions: [],
    }, fields, facts, excerpts)
    expect(out.sources).toEqual({ case: 'instructions', county: 'order-p3-1' })
  })

  it('gives each question the section of its first box', () => {
    const inSections: FillField[] = [
      { name: 'a', type: 'text', page: 1, section: 'Part 1. About you' },
      { name: 'b', type: 'text', page: 2, section: 'Part 2. Your income' },
      { name: 'c', type: 'text', page: 2 },
    ]
    const qs = [
      { text: 'Where do you work?', boxes: ['f2', 'f1'], help: '', researchable: false, search: '' },
      { text: 'What else?', boxes: ['f3'], help: '', researchable: false, search: '' },
    ]
    const out = readServiceAnswer({ answers: [], unsure: [], questions: qs }, inSections, [])
    expect(out.questions[0].section).toBe('Part 2. Your income')
    expect(out.questions[1]).not.toHaveProperty('section')
  })
})
