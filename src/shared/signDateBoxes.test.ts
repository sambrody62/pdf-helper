import { describe, it, expect } from 'vitest'
import type { SignLine } from './blankLines'
import { dateOffers } from './dateBox'
import { isSigned, signBoxes, signDateEmpty } from './signDateBoxes'
import type { FormField, OpenDoc, SignatureOverlay } from './types'

const box = { x: 0.1, y: 0.8, w: 0.4, h: 0.02 }
const text = (name: string, label: string, source = 0): FormField => ({ name, label, type: 'text', source, box })
const line = (name: string, label: string, source = 0): SignLine => ({ name, label, source, box })
const doc = (p: Partial<OpenDoc> = {}): OpenDoc => ({
  name: 'a.pdf', bytes: new Uint8Array([1]), pages: [{ id: 'p0', source: 0, rotation: 0 }, { id: 'p1', source: 1, rotation: 0 }],
  overlays: [], fields: {}, askedFields: [], laterFields: [], status: {}, ...p,
})
const signature = (pageId: string, at = { x: 0.15, y: 0.77, w: 0.2, h: 0.05 }): SignatureOverlay =>
  ({ id: 's1', kind: 'signature', pageId, dataUrl: 'data:', box: at })

describe('signBoxes', () => {
  it('finds a line to sign on and a form box that asks for a signature, never someone else’s', () => {
    const fields = [text('n', 'Name'), text('sig', 'Signature of U.S. person'), text('lawyer', 'Signature of attorney')]
    const lines = [line('sign:p0:4', 'Signature of applicant'), line('sign:p1:2', '(SIGNATURE OF ATTORNEY)', 1)]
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
