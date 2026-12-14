import { describe, it, expect } from 'vitest'
import { docReducer, initialState, type DocAction } from './docReducer'
import { canUndoFill } from './fillUndo'
import type { DocState } from './types'

const DETAILS = { kind: 'details' } as const
const GUESS = { kind: 'guess' } as const
const ASKED = { name: 'County', label: 'County' }
const BEGIN: DocAction = { type: 'fillBegin', id: 'f1' }
const UNDO: DocAction = { type: 'undoFill', id: 'f1' }
const ANSWER = { kind: 'answer' } as const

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
    expect(canUndoFill(run([BEGIN]).lastFill)).toBe(false)
  })

  it('takes back what the Fill wrote and suggested, and the asked marks it added', () => {
    const typed = run([{ type: 'setField', name: 'City', value: 'Austin' }, { type: 'markAsked', boxes: [ASKED] }])
    const before = run([{ type: 'markSaved', doc: typed.doc! }], typed)
    const filled = run([
      BEGIN, sure('Name', 'Jane'), sure('Agree', true), check('SSN', '123-45-6789'),
      { type: 'markAsked', boxes: [{ name: 'Zip', label: 'Zip' }] },
    ], before)
    expect(canUndoFill(filled.lastFill)).toBe(true)
    const undone = docReducer(filled, UNDO)
    expect(undone.doc!.fields).toEqual(before.doc!.fields)
    expect(undone.doc!.status).toEqual(before.doc!.status)
    expect(undone.doc!.askedFields).toEqual([ASKED])
    expect(undone.lastFill).toBeUndefined()
    expect(undone.dirty).toBe(false)
  })

  it('never takes back a box she typed over, emptied or accepted after the Fill', () => {
    const s = run([
      BEGIN, sure('Name', 'Jane'), sure('City', 'Austin'), check('County', 'Travis'), check('Zip', '78701'),
      { type: 'setField', name: 'Name', value: 'Janet' },
      { type: 'setField', name: 'City', value: '' },
      { type: 'accept', name: 'County' },
      UNDO,
    ])
    expect(s.doc!.fields).toEqual({ Name: 'Janet', City: '', County: 'Travis' })
    expect(s.doc!.status).toEqual({ Name: { kind: 'typed' }, County: { kind: 'filled', source: GUESS } })
  })

  it('puts back an earlier suggestion the Fill replaced, and a later mark its answer cleared', () => {
    const s = run([
      check('Name', 'Old guess'), { type: 'markLater', names: ['City'] },
      BEGIN, sure('Name', 'Jane'), sure('City', 'Austin'),
      UNDO,
    ])
    expect(s.doc!.status.Name).toEqual({ kind: 'review', value: 'Old guess', source: GUESS })
    expect(s.doc!.fields).toEqual({})
    expect(s.doc!.laterFields).toEqual(['City'])
  })

  it('keeps a later mark she chose herself during the Fill', () => {
    const s = run([BEGIN, sure('Name', 'Jane'), { type: 'markLater', names: ['County'] }, UNDO])
    expect(s.doc!.laterFields).toEqual(['County'])
  })

  it('a box answered twice in one Fill goes back to how it was before the Fill', () => {
    const s = run([BEGIN, check('Name', 'Guess'), sure('Name', 'Jane'), UNDO])
    expect(s.doc!.status).toEqual({})
    expect(s.doc!.fields).toEqual({})
  })

  it('only takes back the Fill\'s own writes: a private number she picked from You stays', () => {
    const s = run([BEGIN, sure('Name', 'Jane'), sure('SSN', '123-45-6789', false), UNDO])
    expect(s.doc!.fields).toEqual({ SSN: '123-45-6789' })
  })

  it('still works after pages move or turn: boxes go by name', () => {
    const s0 = run([BEGIN, sure('Name', 'Jane')])
    const [first, second] = s0.doc!.pages
    const s = run([{ type: 'movePage', pageId: second.id, to: 0 }, { type: 'rotatePage', pageId: first.id }, UNDO], s0)
    expect(s.doc!.fields).toEqual({})
    expect(s.doc!.pages.map(p => p.id)).toEqual([second.id, first.id])
  })

  it('only the last Fill: a new Fill, a save or closing the PDF ends the chance to undo', () => {
    const filled = run([BEGIN, sure('Name', 'Jane')])
    expect(canUndoFill(run([BEGIN], filled).lastFill)).toBe(false)
    expect(canUndoFill(run([{ type: 'markSaved', doc: filled.doc! }], filled).lastFill)).toBe(false)
    expect(canUndoFill(run([{ type: 'close' }], filled).lastFill)).toBe(false)
  })

  it('Undo with nothing to undo changes nothing', () => {
    const s = run([sure('Name', 'Jane', false)])
    expect(docReducer(s, UNDO)).toBe(s)
  })

  it('a suggestion-only Fill undone leaves the file as it was', () => {
    const s = run([BEGIN, check('Name', 'Jane'), UNDO])
    expect(s.doc!.status).toEqual({})
    expect(s.dirty).toBe(false)
  })

  it('an Undo for an older Fill does nothing to the newer one', () => {
    const s = run([BEGIN, sure('Name', 'Jane'), { type: 'fillBegin', id: 'f2' }, sure('City', 'Austin')])
    const stale = docReducer(s, UNDO)
    expect(stale).toBe(s)
    expect(docReducer(s, { type: 'undoFill', id: 'f2' }).doc!.fields).toEqual({ Name: 'Jane' })
  })

  it('answers written from her own replies are hers: Undo never removes them', () => {
    const s = run([BEGIN, sure('Name', 'Jane'), { type: 'fillSure', byFill: true, rows: [{ name: 'County', value: 'Mercer', source: ANSWER }] }, UNDO])
    expect(s.doc!.fields).toEqual({ County: 'Mercer' })
    expect(s.doc!.status.County).toEqual({ kind: 'filled', source: ANSWER })
    expect(s.dirty).toBe(true)
  })

  it('a Fill of only her own replies leaves nothing to undo', () => {
    const s = run([BEGIN, { type: 'fillSure', byFill: true, rows: [{ name: 'County', value: 'Mercer', source: ANSWER }] }])
    expect(canUndoFill(s.lastFill)).toBe(false)
  })

  it('emailing the PDF ends Undo, as saving does: the sent file holds the answers', () => {
    const s = run([BEGIN, sure('Name', 'Jane'), { type: 'markSent' }])
    expect(canUndoFill(s.lastFill)).toBe(false)
    expect(s.dirty).toBe(true)
  })

  it('after Undo the file is unchanged again when nothing she did since counts as a change', () => {
    const opened = run([])
    expect(run([BEGIN, sure('Name', 'Jane'), UNDO], opened).dirty).toBe(false)
    expect(run([BEGIN, sure('Name', 'Jane'), { type: 'markAsked', boxes: [ASKED] }, UNDO], opened).dirty).toBe(false)
    expect(run([BEGIN, sure('Name', 'Jane'), { type: 'setField', name: 'City', value: 'Austin' }, UNDO], opened).dirty).toBe(true)
    expect(run([BEGIN, check('Zip', '1'), { type: 'accept', name: 'Zip' }, UNDO], opened).dirty).toBe(true)
    expect(run([BEGIN, sure('Name', 'Jane'), { type: 'rotatePage', pageId: opened.doc!.pages[0].id }, UNDO], opened).dirty).toBe(true)
  })
})
