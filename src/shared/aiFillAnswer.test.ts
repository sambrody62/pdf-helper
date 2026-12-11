import { describe, it, expect } from 'vitest'
import { readFillAnswer } from './aiFillAnswer'
import type { FillField } from './aiFillPrompt'

const fields: FillField[] = [
  { name: 'first', type: 'text', page: 1 },
  { name: 'agree', type: 'checkbox', page: 1 },
  { name: 'status', type: 'radio', page: 1, options: [{ value: '1', label: 'Single' }, { value: '2', label: 'Married' }] },
  { name: 'state', type: 'choice', page: 1, options: [{ value: 'NJ', label: 'New Jersey' }] },
]

const answer = (answers: { id: string; value: string }[], unsure: string[] = []) => ({ answers, unsure })

describe('readFillAnswer', () => {
  it('maps ids back to box names and types the values', () => {
    const out = readFillAnswer(answer([
      { id: 'f1', value: ' Jane ' },
      { id: 'f2', value: 'true' },
      { id: 'f3', value: '2' },
      { id: 'f4', value: 'NJ' },
    ]), fields)
    expect(out.values).toEqual({ first: 'Jane', agree: true, status: '2', state: 'NJ' })
  })

  it('accepts a choice by its label and saves its value', () => {
    const out = readFillAnswer(answer([{ id: 'f3', value: 'married' }, { id: 'f4', value: 'New Jersey' }]), fields)
    expect(out.values).toEqual({ status: '2', state: 'NJ' })
  })

  it('reads false for a checkbox and drops answers that do not fit the box', () => {
    const out = readFillAnswer(answer([
      { id: 'f1', value: '   ' },
      { id: 'f2', value: 'false' },
      { id: 'f3', value: 'Divorced' },
      { id: 'f9', value: 'x' },
    ]), fields)
    expect(out.values).toEqual({ agree: false })
  })

  it('maps unsure ids to names once each and skips unknown ids', () => {
    const out = readFillAnswer(answer([], ['f1', 'f1', 'f3', 'f9']), fields)
    expect(out.unsure).toEqual(['first', 'status'])
  })

  it('skips read-only boxes when numbering ids, as the prompt does', () => {
    const withTotal: FillField[] = [{ name: 'total', type: 'text', page: 1, readOnly: true }, ...fields]
    const out = readFillAnswer(answer([{ id: 'f1', value: 'Jane' }], ['f2']), withTotal)
    expect(out).toEqual({ values: { first: 'Jane' }, unsure: ['agree'] })
  })

  it('returns nothing for an answer of the wrong shape', () => {
    expect(readFillAnswer(null, fields)).toEqual({ values: {}, unsure: [] })
    expect(readFillAnswer({ answers: 'x' }, fields)).toEqual({ values: {}, unsure: [] })
  })
})
