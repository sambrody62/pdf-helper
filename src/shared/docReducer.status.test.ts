import { describe, it, expect } from 'vitest'
import { docReducer, initialState, type DocAction } from './docReducer'
import type { DocState } from './types'

const DETAILS = { kind: 'details' } as const
const PAPER = { kind: 'paper', title: 'Lease', page: 2 } as const

function run(actions: DocAction[], pageCount = 2): DocState {
  const open: DocAction = { type: 'open', name: 'form.pdf', bytes: new Uint8Array([1]), pageCount }
  return [open, ...actions].reduce(docReducer, initialState)
}

describe('docReducer field status', () => {
  it('opens with no status', () => {
    expect(run([]).doc!.status).toEqual({})
  })

  it('marks a box she typed as typed, and an emptied box as having no status', () => {
    let s = run([{ type: 'setField', name: 'City', value: 'Austin' }])
    expect(s.doc!.status.City).toEqual({ kind: 'typed' })
    s = docReducer(s, { type: 'setField', name: 'City', value: '' })
    expect(s.doc!.status.City).toBeUndefined()
  })

  it('fills boxes with their source, but never one she typed or one that has a value', () => {
    const s = run([
      { type: 'setField', name: 'City', value: 'Austin' },
      { type: 'fillSure', rows: [
        { name: 'City', value: 'Dallas', source: DETAILS },
        { name: 'Name', value: 'Jane', source: DETAILS },
        { name: 'Agree', value: true, source: PAPER },
      ] },
      { type: 'fillSure', rows: [{ name: 'Name', value: 'Joan', source: PAPER }] },
    ])
    expect(s.doc!.fields).toEqual({ City: 'Austin', Name: 'Jane', Agree: true })
    expect(s.doc!.status).toEqual({ City: { kind: 'typed' }, Name: { kind: 'filled', source: DETAILS }, Agree: { kind: 'filled', source: PAPER } })
    expect(s.dirty).toBe(true)
  })

  it('ignores answers and suggestions meant for another PDF (one opened before this one)', () => {
    const before = new Uint8Array([9])
    const s = run([
      { type: 'fillSure', file: before, rows: [{ name: 'Name', value: 'Jane', source: DETAILS }] },
      { type: 'suggest', file: before, rows: [{ name: 'City', value: 'Austin', source: DETAILS }] },
    ])
    expect(s.doc!.fields).toEqual({})
    expect(s.doc!.status).toEqual({})
    expect(s.dirty).toBe(false)
    const mine = run([])
    const t = docReducer(mine, { type: 'fillSure', file: mine.doc!.bytes, rows: [{ name: 'Name', value: 'Jane', source: DETAILS }] })
    expect(t.doc!.fields).toEqual({ Name: 'Jane' })
  })

  it('a fill that changes nothing leaves the file unchanged', () => {
    const s = run([{ type: 'fillSure', rows: [] }])
    expect(s.dirty).toBe(false)
  })

  it('a filled box is no longer waiting for later', () => {
    const s = run([{ type: 'markLater', names: ['Name'] }, { type: 'fillSure', rows: [{ name: 'Name', value: 'Jane', source: DETAILS }] }])
    expect(s.doc!.laterFields).toEqual([])
  })

  it('a suggestion changes neither the boxes nor the unsaved mark', () => {
    const s = run([{ type: 'suggest', rows: [{ name: 'Name', value: 'Jane', source: PAPER }] }])
    expect(s.doc!.fields).toEqual({})
    expect(s.dirty).toBe(false)
    expect(s.doc!.status.Name).toEqual({ kind: 'review', value: 'Jane', source: PAPER })
  })

  it('never suggests over a box she typed', () => {
    const s = run([{ type: 'setField', name: 'Name', value: 'Ann' }, { type: 'suggest', rows: [{ name: 'Name', value: 'Jane', source: PAPER }] }])
    expect(s.doc!.status.Name).toEqual({ kind: 'typed' })
  })

  it('accepting puts the suggestion in with its source; dismissing clears it', () => {
    const suggest: DocAction = { type: 'suggest', rows: [{ name: 'Name', value: 'Jane', source: PAPER }, { name: 'City', value: 'Austin', source: DETAILS }] }
    let s = run([suggest, { type: 'markLater', names: ['Name'] }, { type: 'accept', name: 'Name' }])
    expect(s.doc!.fields).toEqual({ Name: 'Jane' })
    expect(s.doc!.status.Name).toEqual({ kind: 'filled', source: PAPER })
    expect(s.doc!.laterFields).toEqual([])
    expect(s.dirty).toBe(true)
    s = docReducer(s, { type: 'dismiss', name: 'City' })
    expect(s.doc!.status.City).toBeUndefined()
    expect(s.doc!.fields.City).toBeUndefined()
  })

  it('accepting or dismissing a box with no suggestion does nothing', () => {
    const s = run([{ type: 'setField', name: 'Name', value: 'Ann' }])
    expect(docReducer(s, { type: 'accept', name: 'Name' })).toBe(s)
    expect(docReducer(s, { type: 'dismiss', name: 'Name' })).toBe(s)
  })

  it('typing in a box with a suggestion makes it typed', () => {
    const s = run([{ type: 'suggest', rows: [{ name: 'Name', value: 'Jane', source: PAPER }] }, { type: 'setField', name: 'Name', value: 'Joan' }])
    expect(s.doc!.status.Name).toEqual({ kind: 'typed' })
  })

  it('turning, moving and deleting pages keep the status by box name', () => {
    let s = run([{ type: 'setField', name: 'Name', value: 'Ann' }, { type: 'suggest', rows: [{ name: 'City', value: 'Austin', source: DETAILS }] }], 3)
    const before = s.doc!.status
    const [a, b] = s.doc!.pages
    s = docReducer(s, { type: 'rotatePage', pageId: a.id })
    s = docReducer(s, { type: 'movePage', pageId: b.id, to: 0 })
    s = docReducer(s, { type: 'deletePage', pageId: a.id })
    expect(s.doc!.status).toEqual(before)
  })

  it('closing clears it', () => {
    const s = run([{ type: 'setField', name: 'Name', value: 'Ann' }, { type: 'close' }])
    expect(s.doc).toBeNull()
    expect(run([]).doc!.status).toEqual({})
  })
})
