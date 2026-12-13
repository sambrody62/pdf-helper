import { describe, it, expect } from 'vitest'
import type { AiField } from './describeFields'
import type { Suggestion } from './fillRows'
import { isSure, type Evidence } from './sureRule'

const text: AiField = { name: 'case', type: 'text', page: 1, label: 'Case number' }
const state: AiField = { name: 'st', type: 'choice', page: 1, label: 'State', options: [{ value: 'nj', label: 'New Jersey' }] }
const row = (p: Partial<Suggestion>): Suggestion => ({ field: text, value: '', use: true, ...p })

const evidence: Evidence = {
  details: ['Jane Doe', '609-555-0142', '[SSN]'],
  replies: ['Mercer', 'New Jersey'],
  told: ['My middle name is Quinn'],
  papers: [
    { title: 'Court order', text: 'Case No. 22-FA-1.  Judge   Ann Lee, filed 01/02/2025.' },
    { title: 'Lease', text: 'Rent is due monthly.' },
  ],
}

describe('isSure: answers backed by her own data write in, everything else waits for her check', () => {
  it('a paper-sourced row whose value is in the excerpt text is sure', () => {
    expect(isSure(row({ value: '22-FA-1', source: { kind: 'paper', title: 'Court order', page: 3 } }), evidence)).toBe(true)
  })

  it('a paper-sourced row whose value is not in the excerpt is unsure', () => {
    expect(isSure(row({ value: '22-FA-2', source: { kind: 'paper', title: 'Court order' } }), evidence)).toBe(false)
    expect(isSure(row({ value: 'FA', source: { kind: 'paper', title: 'Court order' } }), evidence)).toBe(true)
    expect(isSure(row({ value: 'Ann Lee', source: { kind: 'paper', title: 'Lease' } }), evidence)).toBe(false)
  })

  it('a value from one paper does not count as found in another', () => {
    expect(isSure(row({ value: 'Ann Lee', source: { kind: 'paper', title: 'Unknown paper' } }), evidence)).toBe(false)
  })

  it('spacing, case and edge punctuation differences still count as a match', () => {
    expect(isSure(row({ value: ' judge ann LEE ', source: { kind: 'paper', title: 'Court order' } }), evidence)).toBe(true)
    expect(isSure(row({ value: '"22-fa-1".', source: { kind: 'paper', title: 'Court order' } }), evidence)).toBe(true)
  })

  it('number-like values compare by their digits only', () => {
    expect(isSure(row({ value: '1/2/2025', source: { kind: 'paper', title: 'Court order' } }), evidence)).toBe(false)
    expect(isSure(row({ value: '01-02-2025', source: { kind: 'paper', title: 'Court order' } }), evidence)).toBe(true)
    expect(isSure(row({ value: '(609) 555-0142', source: { kind: 'details' } }), evidence)).toBe(true)
    expect(isSure(row({ value: '0142', source: { kind: 'details' } }), evidence)).toBe(false)
  })

  it('a details row matching a stored value is sure; one that does not match is unsure', () => {
    expect(isSure(row({ value: 'jane doe', source: { kind: 'details' } }), evidence)).toBe(true)
    expect(isSure(row({ value: '[SSN]', source: { kind: 'details' } }), evidence)).toBe(true)
    expect(isSure(row({ value: 'Jane Q. Doe', source: { kind: 'details' } }), evidence)).toBe(false)
  })

  it('a match from her saved details on this device is sure unless it is a guess to check', () => {
    expect(isSure(row({ value: 'Anything', local: true, source: { kind: 'details' } }), evidence)).toBe(true)
    expect(isSure(row({ value: 'Anything', local: true, check: true, source: { kind: 'details' } }), evidence)).toBe(false)
  })

  it('an answer row equal to her reply is sure, and a choice counts by the words she saw', () => {
    expect(isSure(row({ value: 'mercer', source: { kind: 'answer' } }), evidence)).toBe(true)
    expect(isSure(row({ field: state, value: 'nj', source: { kind: 'answer' } }), evidence)).toBe(true)
    expect(isSure(row({ value: 'Mercer County', source: { kind: 'answer' } }), evidence)).toBe(false)
    expect(isSure(row({ value: 'Quinn', source: { kind: 'answer' } }), evidence)).toBe(true)
  })

  it('an instructions-sourced, note-sourced or unsourced row is unsure', () => {
    expect(isSure(row({ value: 'Jane Doe', source: { kind: 'instructions', page: 2 } }), evidence)).toBe(false)
    expect(isSure(row({ value: 'Jane Doe', source: { kind: 'note' } }), evidence)).toBe(false)
    expect(isSure(row({ value: 'Jane Doe' }), evidence)).toBe(false)
  })

  it('a row with check is unsure, even when the value is in the paper', () => {
    expect(isSure(row({ value: '22-FA-1', check: true, source: { kind: 'paper', title: 'Court order' } }), evidence)).toBe(false)
  })

  it('a tick box answer is never sure from the AI', () => {
    expect(isSure(row({ value: true, source: { kind: 'answer' } }), evidence)).toBe(false)
  })
})
