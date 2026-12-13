import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { DocAction } from '../../shared/docReducer'
import type { OpenDoc } from '../../shared/types'
import { applyRows } from './applyRows'
import type { AiField } from './describeFields'
import type { Suggestion } from './fillRows'

const part = (n: number): AiField => ({ name: `ssn${n}`, type: 'text', page: 1, label: `Social security number (part ${n})` })
const order = [part(1), part(2), part(3)]
const doc = { name: 'a.pdf', bytes: new Uint8Array(), pages: [{ id: 'p1', source: 0, rotation: 0 }], overlays: [], fields: { ssn1: '123' }, askedFields: [], laterFields: [], status: { ssn1: { kind: 'typed' } } } as OpenDoc
const evidence = { details: [], replies: [], told: [], papers: [], theirs: new Set<string>() }

describe('applyRows', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ ssn: '123-45-6789' }))
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q }))
  })

  it('splits her number right over the parts left, even when she typed the first part herself', async () => {
    const dispatch = vi.fn<(a: DocAction) => void>()
    const rows: Suggestion[] = [2, 3].map(n => ({ field: part(n), value: '[SSN]', use: true, source: { kind: 'details' } }))
    await applyRows(rows, evidence, order, { doc: () => doc, saved: () => ({}), dispatch, signal: new AbortController().signal })
    expect(dispatch).toHaveBeenCalledWith({ type: 'suggest', rows: [
      { name: 'ssn2', value: '45', source: { kind: 'details' } },
      { name: 'ssn3', value: '6789', source: { kind: 'details' } },
    ] })
  })

  it('shows answers to check only after the sure ones are written', async () => {
    const dispatch = vi.fn<(a: DocAction) => void>()
    const name: AiField = { name: 'nm', type: 'text', page: 1, label: 'Name' }
    const rows: Suggestion[] = [
      { field: name, value: 'Jane', use: true, local: true, source: { kind: 'details' } },
      { field: part(2), value: '[SSN]', use: true, source: { kind: 'details' } },
    ]
    await applyRows(rows, evidence, [name, ...order], { doc: () => doc, saved: () => ({}), dispatch, signal: new AbortController().signal })
    expect(dispatch.mock.calls.map(([a]) => a.type)).toEqual(['fillSure', 'suggest'])
  })
})
