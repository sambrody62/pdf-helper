import { describe, it, expect } from 'vitest'
import { EMPTY_DETAILS } from '../../shared/myDetails'
import type { FormField, OpenDoc } from '../../shared/types'
import { boxItems, itemFor, taxIdValues, type BoxInputs } from './boxQuestions'

const at = (y: number) => ({ x: 0.1, y, w: 0.3, h: 0.02 })
const text = (name: string, label: string, y: number, source = 0): FormField => ({ name, label, type: 'text', source, box: at(y) })
const doc = (p: Partial<OpenDoc> = {}): OpenDoc => ({
  name: 'a.pdf', bytes: new Uint8Array([1]), pages: [{ id: 'p0', source: 0, rotation: 0 }],
  overlays: [], fields: {}, askedFields: [], laterFields: [], status: {}, ...p,
})
const W9: FormField[] = [
  text('name', 'Name', 0.1),
  text('s1', 'Social security number (part 1)', 0.4), text('s2', 'Social security number (part 2)', 0.4), text('s3', 'Social security number (part 3)', 0.4),
  text('e1', 'Employer identification number (part 1)', 0.45), text('e2', 'Employer identification number (part 2)', 0.45),
  text('date', 'Date', 0.7),
]
const input = (p: Partial<BoxInputs> = {}): BoxInputs => ({
  fields: W9, lines: [{ name: 'sign:p0:9', label: 'Signature of U.S. person', source: 0, box: at(0.69) }],
  doc: doc(), saved: {}, details: EMPTY_DETAILS, skip: new Set(), ...p,
})

describe('boxItems', () => {
  it('asks which number goes on a form with SSN or EIN boxes, then the signature and the date in the paper’s order', () => {
    expect(boxItems(input()).map(i => [i.kind, i.name])).toEqual([['secret', 's1'], ['sign', 'sign:p0:9'], ['date', 'date']])
    expect(boxItems(input())[0]).toMatchObject({ kinds: ['ssn', 'ein'], groups: { ssn: ['s1', 's2', 's3'], ein: ['e1', 'e2'] } })
  })

  it('asks for a lone SSN box only when You has no SSN, and never once either number is in', () => {
    const fields = [text('n', 'Full name', 0.1), text('ssn', 'Social Security number', 0.2)]
    expect(boxItems(input({ fields, lines: [] }))).toMatchObject([{ kind: 'secret', name: 'ssn', kinds: ['ssn'] }])
    expect(boxItems(input({ fields, lines: [], details: { ...EMPTY_DETAILS, ssn: '123-45-6789' } }))).toEqual([])
    expect(boxItems(input({ doc: doc({ fields: { e1: '12', e2: '3456789' } }) })).map(i => i.kind)).toEqual(['sign', 'date'])
  })

  it('skips a signed line, a box with an answer (or saved in the PDF), one with a status, and the ones in `skip`', () => {
    const signed = doc({ overlays: [{ id: 'o', kind: 'signature', pageId: 'p0', dataUrl: '', box: { x: 0.15, y: 0.66, w: 0.2, h: 0.05 } }] })
    expect(boxItems(input({ doc: signed })).map(i => i.kind)).toEqual(['secret', 'date'])
    expect(boxItems(input({ saved: { date: '01/01/2026' } })).map(i => i.kind)).toEqual(['secret', 'sign'])
    const pending = doc({ status: { date: { kind: 'review', value: '12/12/2026', source: { kind: 'guess' } } } })
    expect(boxItems(input({ doc: pending })).map(i => i.kind)).toEqual(['secret', 'sign'])
    expect(boxItems(input({ skip: new Set(['s1', 'sign:p0:9']) })).map(i => i.kind)).toEqual(['date'])
  })
})

describe('taxIdValues', () => {
  it('asks nothing about a signature or date on a page she deleted', () => {
    const fields = [text('sig', 'Signature', 0.5, 1), text('d', 'Date', 0.5, 1), text('n', 'Name', 0.1)]
    expect(boxItems(input({ fields, lines: [] }))).toEqual([])
  })

  it('puts the 9 digits into the number’s own boxes the way Fill would', () => {
    expect(taxIdValues(W9, 'ein', '123456789')).toEqual({ e1: '12', e2: '3456789' })
    expect(taxIdValues(W9, 'ssn', '123456789')).toEqual({ s1: '123', s2: '45', s3: '6789' })
  })
})

describe('itemFor', () => {
  it('finds a box’s question; one of the EIN boxes gives the EIN question, pointed at its first box', () => {
    const items = boxItems(input())
    expect(itemFor(items, 'date')).toMatchObject({ kind: 'date', name: 'date' })
    expect(itemFor(items, 'e2')).toMatchObject({ kind: 'secret', name: 'e1', kinds: ['ein'] })
    expect(itemFor(items, 'name')).toBeNull()
  })
})
