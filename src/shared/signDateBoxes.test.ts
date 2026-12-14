import { describe, it, expect } from 'vitest'
import type { SignLine } from './blankLines'
import { dateOffers } from './dateBox'
import { herDates, isSigned, signBoxes, signDateEmpty } from './signDateBoxes'
import type { FormField, OpenDoc, SignatureOverlay } from './types'

const box = { x: 0.1, y: 0.8, w: 0.4, h: 0.02 }
const text = (name: string, label: string, source = 0, at = box): FormField => ({ name, label, type: 'text', source, box: at })
const line = (name: string, label: string, source = 0, at = box): SignLine => ({ name, label, source, box: at })
const high = { x: 0.5, y: 0.3, w: 0.4, h: 0.02 }
const low = { x: 0.5, y: 0.8, w: 0.4, h: 0.02 }
const doc = (p: Partial<OpenDoc> = {}): OpenDoc => ({
  name: 'a.pdf', bytes: new Uint8Array([1]), pages: [{ id: 'p0', source: 0, rotation: 0 }, { id: 'p1', source: 1, rotation: 0 }],
  overlays: [], fields: {}, askedFields: [], laterFields: [], status: {}, ...p,
})
const signature = (pageId: string, at = { x: 0.15, y: 0.77, w: 0.2, h: 0.05 }): SignatureOverlay =>
  ({ id: 's1', kind: 'signature', pageId, dataUrl: 'data:', box: at })

describe('signBoxes', () => {
  it('finds a line to sign on and a form box that asks for a signature, never someone else’s', () => {
    const fields = [text('n', 'Name'), text('sig', 'Signature of U.S. person'), text('lawyer', 'Signature of attorney')]
    const lines = [line('sign:p0:4', 'Signature of applicant', 0, low), line('sign:p1:2', '(SIGNATURE OF ATTORNEY)', 1)]
    expect(signBoxes(fields, lines).map(b => [b.name, b.label])).toEqual([
      ['sig', 'Signature of U.S. person'], ['sign:p0:4', 'Signature of applicant'],
    ])
  })
})

describe('isSigned', () => {
  it('counts a signature placed on the box’s page over the line, not one elsewhere', () => {
    const [sign] = signBoxes([], [line('sign:p0:1', 'Signature')])
    expect(isSigned(sign, doc({ overlays: [signature('p0')] }))).toBe(true)
    expect(isSigned(sign, doc({ overlays: [signature('p1')] }))).toBe(false)
    expect(isSigned(sign, doc({ overlays: [signature('p0', { x: 0.1, y: 0.2, w: 0.2, h: 0.05 })] }))).toBe(false)
  })
})

describe('dateOffers', () => {
  it('finds "Date" and "Date signed", the first part of a date in parts, and not "Date of birth"', () => {
    const fields = [text('d', 'Date'), text('ds', 'Date signed'), text('dob', 'Date of birth'),
      text('p1', 'Date (part 1)'), text('p2', 'Date (part 2)'), text('p3', 'Date (part 3)')]
    expect(dateOffers(fields, () => true).map(f => f.field.name)).toEqual(['d', 'ds', 'p1'])
  })
})

describe('signDateEmpty', () => {
  it('lists an unsigned signature box and an empty date box as "Signature" and "Date", with their pages', () => {
    const rows = signDateEmpty(doc(), [text('sig', 'Signature of U.S. person'), text('d', 'Date')], [])
    expect(rows).toEqual([{ name: 'sig', label: 'Signature', pageId: 'p0' }, { name: 'd', label: 'Date', pageId: 'p0' }])
  })

  it('leaves out a signed line and a dated box, and names the page when the same word shows twice', () => {
    const lines = [line('sign:p0:1', 'Signature'), line('sign:p1:1', 'Signature', 1)]
    const rows = signDateEmpty(doc({ overlays: [signature('p1')], fields: { d: '12/12/2026' } }), [text('d', 'Date')], lines)
    expect(rows).toEqual([{ name: 'sign:p0:1', label: 'Signature', pageId: 'p0' }])
    const both = signDateEmpty(doc(), [], lines)
    expect(both.map(r => r.label)).toEqual(['Signature, page 1', 'Signature, page 2'])
  })

  it('leaves out a date on a page she signs nowhere (a lawyer’s), when the form has places for her to sign', () => {
    const lines = [line('sign:p0:1', 'Signature'), line('sign:p1:1', 'Signature of attorney', 1)]
    const rows = signDateEmpty(doc(), [text('d0', 'Date'), text('d1', 'Date', 1)], lines)
    expect(rows.map(r => r.name)).toEqual(['sign:p0:1', 'd0'])
    expect(signDateEmpty(doc(), [text('d1', 'Date', 1)], []).map(r => r.name)).toEqual(['d1'])
  })
})

describe('herDates', () => {
  it('a date goes with the signature nearest it: hers is asked, a lawyer’s on the same page is not', () => {
    const lines = [line('sign:p0:1', 'Signature', 0, high), line('sign:p0:2', 'Signature of attorney', 0, low)]
    const fields = [text('d1', 'Date', 0, { ...high, x: 0.1 }), text('d2', 'Date', 0, { ...low, x: 0.1 })]
    expect(herDates(fields, lines, () => true).map(d => d.field.name)).toEqual(['d1'])
  })

  it('leaves out a date in a part of the form for someone else', () => {
    const fields = [{ ...text('d', 'Date'), section: 'THIS SECTION TO BE COMPLETED BY EMPLOYER ONLY' }]
    expect(herDates(fields, [], () => true)).toEqual([])
  })

  it('never offers, asks about or pairs a date with a photo signature line the AI read as someone else’s', () => {
    const staff = { ...text('s', 'Signature', 0, high), photo: true as const, read: true as const, theirs: true as const }
    const date = text('d', 'Date', 0, { ...high, x: 0.1 })
    expect(signBoxes([staff, date], [])).toEqual([])
    expect(herDates([staff, date], [], () => true)).toEqual([])
    expect(signDateEmpty(doc(), [staff, date], [])).toEqual([])
  })

  it('leaves out a date line the AI read on a photo as someone else’s', () => {
    expect(herDates([{ ...text('d', 'Date'), photo: true, read: true, theirs: true }], [], () => true)).toEqual([])
  })
})

describe('signBoxes, two finds of one place', () => {
  it('keeps the form’s signature box and drops a line found just under it', () => {
    const lines = [line('sign:p0:2', 'Signature', 0, { ...box, y: box.y + 0.025 })]
    expect(signBoxes([text('sig', 'Signature of applicant')], lines).map(s => s.name)).toEqual(['sig'])
    expect(signBoxes([text('sig', 'Signature of applicant', 1)], lines).map(s => s.name)).toEqual(['sig', 'sign:p0:2'])
  })
})

describe('signDateEmpty after a page is deleted', () => {
  it('lists nothing from a page no longer in the document', () => {
    const fields = [text('sig', 'Signature', 1), text('d', 'Date', 1), text('s0', 'Signature')]
    const rows = signDateEmpty(doc({ pages: [{ id: 'p0', source: 0, rotation: 0 }] }), fields, [])
    expect(rows.map(r => r.name)).toEqual(['s0'])
  })
})
