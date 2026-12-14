import { describe, it, expect } from 'vitest'
import { docReducer, initialState } from './docReducer'
import type { DocState, Overlay } from './types'

const bytes = new Uint8Array([1, 2, 3])

function opened(pageCount = 3): DocState {
  return docReducer(initialState, { type: 'open', name: 'form.pdf', bytes, pageCount })
}

const text = (pageId: string, id = 'o1'): Overlay => ({
  id, pageId, kind: 'text', text: 'hi', fontSize: 0.02, box: { x: 0.1, y: 0.1, w: 0.2, h: 0.03 },
})

describe('docReducer', () => {
  it('opens a document with one page ref per page and empty edits', () => {
    const s = opened(3)
    expect(s.doc?.name).toBe('form.pdf')
    expect(s.doc?.pages.map(p => p.source)).toEqual([0, 1, 2])
    expect(new Set(s.doc?.pages.map(p => p.id)).size).toBe(3)
    expect(s.doc?.overlays).toEqual([])
    expect(s.doc?.fields).toEqual({})
  })

  it('opening a new file clears the old edits and resets the tool', () => {
    let s = opened()
    s = docReducer(s, { type: 'addOverlay', overlay: text(s.doc!.pages[0].id) })
    s = docReducer(s, { type: 'setTool', tool: { kind: 'text' } })
    s = docReducer(s, { type: 'open', name: 'b.pdf', bytes, pageCount: 1 })
    expect(s.doc?.overlays).toEqual([])
    expect(s.tool).toEqual({ kind: 'select' })
  })

  it('closes the document', () => {
    expect(docReducer(opened(), { type: 'close' }).doc).toBeNull()
  })

  it('sets form field values', () => {
    let s = opened()
    s = docReducer(s, { type: 'setField', name: 'First', value: 'Jane' })
    s = docReducer(s, { type: 'setFields', values: { Agree: true, City: 'Austin' } })
    expect(s.doc?.fields).toEqual({ First: 'Jane', Agree: true, City: 'Austin' })
  })

  it('adds, selects, updates and removes overlays', () => {
    let s = opened()
    const pid = s.doc!.pages[0].id
    s = docReducer(s, { type: 'addOverlay', overlay: text(pid) })
    expect(s.selectedOverlayId).toBe('o1')
    s = docReducer(s, { type: 'updateOverlay', id: 'o1', patch: { text: 'bye' } })
    expect((s.doc!.overlays[0] as { text: string }).text).toBe('bye')
    s = docReducer(s, { type: 'removeOverlay', id: 'o1' })
    expect(s.doc?.overlays).toEqual([])
    expect(s.selectedOverlayId).toBeNull()
  })

  it('deleting a page removes its overlays but never the last page', () => {
    let s = opened(2)
    const [a, b] = s.doc!.pages
    s = docReducer(s, { type: 'addOverlay', overlay: text(a.id, 'x') })
    s = docReducer(s, { type: 'addOverlay', overlay: text(b.id, 'y') })
    s = docReducer(s, { type: 'deletePage', pageId: a.id })
    expect(s.doc?.pages.map(p => p.id)).toEqual([b.id])
    expect(s.doc?.overlays.map(o => o.id)).toEqual(['y'])
    const same = docReducer(s, { type: 'deletePage', pageId: b.id })
    expect(same.doc?.pages).toHaveLength(1)
  })

  it('moves a page to a new position', () => {
    let s = opened(3)
    const ids = s.doc!.pages.map(p => p.id)
    s = docReducer(s, { type: 'movePage', pageId: ids[0], to: 2 })
    expect(s.doc?.pages.map(p => p.id)).toEqual([ids[1], ids[2], ids[0]])
    s = docReducer(s, { type: 'movePage', pageId: ids[0], to: 99 })
    expect(s.doc?.pages.map(p => p.id)).toEqual([ids[1], ids[2], ids[0]])
  })

  it('rotates a page clockwise and wraps at 360', () => {
    let s = opened(1)
    const id = s.doc!.pages[0].id
    for (let i = 0; i < 5; i++) s = docReducer(s, { type: 'rotatePage', pageId: id })
    expect(s.doc?.pages[0].rotation).toBe(90)
  })

  it('a newly opened document has no changes', () => {
    expect(opened().dirty).toBe(false)
    expect(initialState.dirty).toBe(false)
  })

  it('any edit to fields, marks or pages counts as a change', () => {
    const base = opened(2)
    const [a, b] = base.doc!.pages
    const edits = [
      { type: 'setField', name: 'a', value: 'b' },
      { type: 'setFields', values: { a: true } },
      { type: 'addOverlay', overlay: text(a.id) },
      { type: 'rotatePage', pageId: a.id },
      { type: 'movePage', pageId: a.id, to: 1 },
      { type: 'deletePage', pageId: b.id },
    ] as const
    for (const e of edits) expect(docReducer(base, e).dirty).toBe(true)
    const withMark = { ...docReducer(base, { type: 'addOverlay', overlay: text(a.id) }), dirty: false }
    expect(docReducer(withMark, { type: 'updateOverlay', id: 'o1', patch: { text: 'x' } }).dirty).toBe(true)
    expect(docReducer(withMark, { type: 'removeOverlay', id: 'o1' }).dirty).toBe(true)
  })

  it('picking a tool or a mark is not a change', () => {
    let s = opened()
    s = docReducer(s, { type: 'setTool', tool: { kind: 'text' } })
    s = docReducer(s, { type: 'selectOverlay', id: null })
    expect(s.dirty).toBe(false)
  })

  it('saving marks the document as unchanged, and opening again starts clean', () => {
    let s = docReducer(opened(), { type: 'setField', name: 'a', value: 'b' })
    s = docReducer(s, { type: 'markSaved', doc: s.doc! })
    expect(s.dirty).toBe(false)
    expect(s.doc?.fields).toEqual({ a: 'b' })
    s = docReducer(s, { type: 'setField', name: 'a', value: 'c' })
    expect(docReducer(s, { type: 'open', name: 'b.pdf', bytes, pageCount: 1 }).dirty).toBe(false)
    expect(docReducer(s, { type: 'close' }).dirty).toBe(false)
  })

  it('a save of an older copy does not count later changes as saved', () => {
    const saved = docReducer(opened(), { type: 'setField', name: 'a', value: 'b' })
    const later = docReducer(saved, { type: 'setField', name: 'a', value: 'c' })
    expect(docReducer(later, { type: 'markSaved', doc: saved.doc! }).dirty).toBe(true)
    expect(docReducer(later, { type: 'markSaved', doc: later.doc! }).dirty).toBe(false)
  })

  it('keeps what the AI read on a photo page with this file, without counting it as her change', () => {
    const read = { lines: [], boxes: [] }
    const s = docReducer(opened(2), { type: 'photoRead', file: bytes, source: 1, read })
    expect(s.doc?.photoRead).toEqual({ 1: read })
    expect(s.dirty).toBe(false)
    const other = docReducer(s, { type: 'photoRead', file: new Uint8Array([9]), source: 0, read })
    expect(other).toBe(s)
  })

  it('ignores edits when no document is open', () => {
    expect(docReducer(initialState, { type: 'setField', name: 'a', value: 'b' })).toBe(initialState)
  })
})
