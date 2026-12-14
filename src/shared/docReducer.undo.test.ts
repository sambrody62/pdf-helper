import { describe, it, expect } from 'vitest'
import { docReducer, initialState, type DocAction } from './docReducer'
import { canUndoFill } from './fillUndo'
import type { DocState } from './types'

const DETAILS = { kind: 'details' } as const
const GUESS = { kind: 'guess' } as const
const ASKED = { name: 'County', label: 'County' }

function run(actions: DocAction[], from?: DocState): DocState {
  const start = from ?? docReducer(initialState, { type: 'open', name: 'form.pdf', bytes: new Uint8Array([1]), pageCount: 2 })
  return actions.reduce(docReducer, start)
}

const sure = (name: string, value: string | boolean, byFill = true): DocAction =>
  ({ type: 'fillSure', rows: [{ name, value, source: DETAILS }], ...(byFill ? { byFill: true as const } : {}) })
const check = (name: string, value: string): DocAction => ({ type: 'suggest', rows: [{ name, value, source: GUESS }], byFill: true })

describe('docReducer: Undo for the last Fill', () => {
  it('nothing to undo before a Fill, or when the Fill wrote nothing', () => {
    expect(canUndoFill(run([]).lastFill)).toBe(false)
    expect(canUndoFill(run([{ type: 'fillBegin' }]).lastFill)).toBe(false)
  })

  it('takes back what the Fill wrote and suggested, and the asked marks it added', () => {
    const typed = run([{ type: 'setField', name: 'City', value: 'Austin' }, { type: 'markAsked', boxes: [ASKED] }])
    const before = run([{ type: 'markSaved', doc: typed.doc! }], typed)
    const filled = run([
      { type: 'fillBegin' }, sure('Name', 'Jane'), sure('Agree', true), check('SSN', '123-45-6789'),
      { type: 'markAsked', boxes: [{ name: 'Zip', label: 'Zip' }] },
    ], before)
    expect(canUndoFill(filled.lastFill)).toBe(true)
    const undone = docReducer(filled, { type: 'undoFill' })
    expect(undone.doc!.fields).toEqual(before.doc!.fields)
    expect(undone.doc!.status).toEqual(before.doc!.status)
    expect(undone.doc!.askedFields).toEqual([ASKED])
    expect(undone.lastFill).toBeUndefined()
    expect(undone.dirty).toBe(true)
  })

  it('never takes back a box she typed over, emptied or accepted after the Fill', () => {
    const s = run([
      { type: 'fillBegin' }, sure('Name', 'Jane'), sure('City', 'Austin'), check('County', 'Travis'), check('Zip', '78701'),
      { type: 'setField', name: 'Name', value: 'Janet' },
      { type: 'setField', name: 'City', value: '' },
      { type: 'accept', name: 'County' },
      { type: 'undoFill' },
    ])
    expect(s.doc!.fields).toEqual({ Name: 'Janet', City: '', County: 'Travis' })
    expect(s.doc!.status).toEqual({ Name: { kind: 'typed' }, County: { kind: 'filled', source: GUESS } })
  })

  it('puts back an earlier suggestion the Fill replaced, and a later mark its answer cleared', () => {
    const s = run([
      check('Name', 'Old guess'), { type: 'markLater', names: ['City'] },
      { type: 'fillBegin' }, sure('Name', 'Jane'), sure('City', 'Austin'),
      { type: 'undoFill' },
    ])
    expect(s.doc!.status.Name).toEqual({ kind: 'review', value: 'Old guess', source: GUESS })
    expect(s.doc!.fields).toEqual({})
    expect(s.doc!.laterFields).toEqual(['City'])
  })

  it('keeps a later mark she chose herself during the Fill', () => {
    const s = run([{ type: 'fillBegin' }, sure('Name', 'Jane'), { type: 'markLater', names: ['County'] }, { type: 'undoFill' }])
    expect(s.doc!.laterFields).toEqual(['County'])
  })

  it('a box answered twice in one Fill goes back to how it was before the Fill', () => {
    const s = run([{ type: 'fillBegin' }, check('Name', 'Guess'), sure('Name', 'Jane'), { type: 'undoFill' }])
    expect(s.doc!.status).toEqual({})
    expect(s.doc!.fields).toEqual({})
  })

  it('only takes back the Fill\'s own writes: a private number she picked from You stays', () => {
    const s = run([{ type: 'fillBegin' }, sure('Name', 'Jane'), sure('SSN', '123-45-6789', false), { type: 'undoFill' }])
    expect(s.doc!.fields).toEqual({ SSN: '123-45-6789' })
  })

  it('still works after pages move or turn: boxes go by name', () => {
    const s0 = run([{ type: 'fillBegin' }, sure('Name', 'Jane')])
    const [first, second] = s0.doc!.pages
    const s = run([{ type: 'movePage', pageId: second.id, to: 0 }, { type: 'rotatePage', pageId: first.id }, { type: 'undoFill' }], s0)
    expect(s.doc!.fields).toEqual({})
    expect(s.doc!.pages.map(p => p.id)).toEqual([second.id, first.id])
  })

  it('only the last Fill: a new Fill, a save or closing the PDF ends the chance to undo', () => {
    const filled = run([{ type: 'fillBegin' }, sure('Name', 'Jane')])
    expect(canUndoFill(run([{ type: 'fillBegin' }], filled).lastFill)).toBe(false)
    expect(canUndoFill(run([{ type: 'markSaved', doc: filled.doc! }], filled).lastFill)).toBe(false)
    expect(canUndoFill(run([{ type: 'close' }], filled).lastFill)).toBe(false)
  })

  it('Undo with nothing to undo changes nothing', () => {
    const s = run([sure('Name', 'Jane', false)])
    expect(docReducer(s, { type: 'undoFill' })).toBe(s)
  })

  it('a suggestion-only Fill undone leaves the file as it was', () => {
    const s = run([{ type: 'fillBegin' }, check('Name', 'Jane'), { type: 'undoFill' }])
    expect(s.doc!.status).toEqual({})
    expect(s.dirty).toBe(false)
  })
})
