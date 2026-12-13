import { describe, it, expect } from 'vitest'
import { stillEmpty } from './StillEmpty'
import type { FormField, OpenDoc } from './types'

const base: OpenDoc = { name: 'a.pdf', bytes: new Uint8Array([1]), pages: [], overlays: [], fields: {}, askedFields: [], laterFields: [], status: {} }

describe('stillEmpty', () => {
  it('lists asked and later boxes with no answer, once each, in the order asked', () => {
    const doc: OpenDoc = {
      ...base,
      fields: { name: 'Jane', kids: false, zip: ' ' },
      askedFields: [{ name: 'county', label: 'County' }, { name: 'name', label: 'Name' }, { name: 'zip', label: 'ZIP' }, { name: 'kids', label: 'Kids' }],
      laterFields: ['zip', 'phone'],
    }
    expect(stillEmpty(doc)).toEqual([{ name: 'county', label: 'County' }, { name: 'zip', label: 'ZIP' }, { name: 'phone', label: 'phone' }])
  })
  it('lists a suggestion still waiting for her check as empty, named by its box, with its page', () => {
    const doc: OpenDoc = {
      ...base,
      pages: [{ id: 'p0', source: 0, rotation: 0 }, { id: 'p1', source: 1, rotation: 0 }],
      askedFields: [{ name: 'county', label: 'County' }],
      laterFields: ['zip'],
      status: {
        city: { kind: 'review', value: 'Trenton', source: { kind: 'guess' } },
        county: { kind: 'review', value: 'Mercer', source: { kind: 'guess' } },
        name: { kind: 'filled', source: { kind: 'details' } },
      },
      fields: { name: 'Jane' },
    }
    const fields: FormField[] = [
      { name: 'city', label: 'City', type: 'text', source: 1, box: { x: 0, y: 0, w: 1, h: 1 } },
      { name: 'zip', label: 'ZIP code', type: 'text', source: 0, box: { x: 0, y: 0, w: 1, h: 1 } },
    ]
    expect(stillEmpty(doc, fields)).toEqual([
      { name: 'county', label: 'County', check: true },
      { name: 'zip', label: 'ZIP code', pageId: 'p0' },
      { name: 'city', label: 'City', pageId: 'p1', check: true },
    ])
  })

  it('lists an unsigned signature line and an empty date box after the rest, and one she left for later once', () => {
    const doc: OpenDoc = { ...base, pages: [{ id: 'p0', source: 0, rotation: 0 }], laterFields: ['sign:p0:3', 'zip'] }
    const fields: FormField[] = [{ name: 'd', label: 'Date', type: 'text', source: 0, box: { x: 0.6, y: 0.9, w: 0.2, h: 0.02 } }]
    const lines = [{ name: 'sign:p0:3', label: 'Signature of applicant', source: 0, box: { x: 0.1, y: 0.9, w: 0.4, h: 0.02 } }]
    expect(stillEmpty(doc, fields, lines)).toEqual([
      { name: 'zip', label: 'zip' },
      { name: 'sign:p0:3', label: 'Signature', pageId: 'p0' },
      { name: 'd', label: 'Date', pageId: 'p0' },
    ])
    const signed = { ...doc, overlays: [{ id: 's', kind: 'signature' as const, pageId: 'p0', dataUrl: '', box: { x: 0.15, y: 0.87, w: 0.2, h: 0.05 } }] }
    expect(stillEmpty(signed, fields, lines).map(b => b.name)).toEqual(['zip', 'd'])
  })
})

describe('stillEmpty date suggestions', () => {
  it('keeps a date waiting for her check as "Date", marked to check', () => {
    const doc: OpenDoc = { ...base, pages: [{ id: 'p0', source: 0, rotation: 0 }], status: { d: { kind: 'review', value: '12/12/2026', source: { kind: 'guess' } } } }
    const fields: FormField[] = [{ name: 'd', label: 'Date', type: 'text', source: 0, box: { x: 0.6, y: 0.9, w: 0.2, h: 0.02 } }]
    expect(stillEmpty(doc, fields)).toEqual([{ name: 'd', label: 'Date', pageId: 'p0', check: true }])
  })
})

describe('stillEmpty dates that are not hers to sign by', () => {
  it('keeps a date she left for later, or the AI asked about, on a page she does not sign', () => {
    const pages: OpenDoc['pages'] = [{ id: 'p0', source: 0, rotation: 0 }, { id: 'p1', source: 1, rotation: 0 }]
    const at = { x: 0.6, y: 0.9, w: 0.2, h: 0.02 }
    const fields: FormField[] = [
      { name: 'd1', label: 'Date', type: 'text', source: 1, box: at },
      { name: 'd2', label: 'Date signed', type: 'text', source: 1, box: { ...at, y: 0.5 } },
    ]
    const lines = [{ name: 'sign:p0:1', label: 'Signature', source: 0, box: at }]
    const doc: OpenDoc = { ...base, pages, laterFields: ['d1'], askedFields: [{ name: 'd2', label: 'Date signed' }] }
    expect(stillEmpty(doc, fields, lines)).toEqual([
      { name: 'd2', label: 'Date signed' },
      { name: 'd1', label: 'Date', pageId: 'p1' },
      { name: 'sign:p0:1', label: 'Signature', pageId: 'p0' },
    ])
  })
})
