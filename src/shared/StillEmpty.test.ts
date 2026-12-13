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
})
