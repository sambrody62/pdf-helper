import { describe, it, expect } from 'vitest'
import { stillEmpty } from './StillEmpty'
import type { OpenDoc } from './types'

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
})
