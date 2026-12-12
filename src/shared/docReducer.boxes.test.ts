import { describe, it, expect } from 'vitest'
import { docReducer, initialState } from './docReducer'
import type { DocState } from './types'

const opened = (): DocState => docReducer(initialState, { type: 'open', name: 'form.pdf', bytes: new Uint8Array([1]), pageCount: 1 })

describe('docReducer: boxes the AI asked about', () => {
  it('opens with no asked or later boxes', () => {
    expect(opened().doc?.askedFields).toEqual([])
    expect(opened().doc?.laterFields).toEqual([])
  })

  it('keeps each asked box once, with its newest label', () => {
    let s = opened()
    s = docReducer(s, { type: 'markAsked', boxes: [{ name: 'county', label: 'County' }] })
    s = docReducer(s, { type: 'markAsked', boxes: [{ name: 'county', label: 'Your county', pageId: 'p1' }, { name: 'zip', label: 'ZIP' }] })
    expect(s.doc?.askedFields).toEqual([{ name: 'county', label: 'Your county', pageId: 'p1' }, { name: 'zip', label: 'ZIP' }])
  })

  it('marks boxes for later once each, and clears them', () => {
    let s = opened()
    s = docReducer(s, { type: 'markLater', names: ['county', 'zip'] })
    s = docReducer(s, { type: 'markLater', names: ['zip'] })
    expect(s.doc?.laterFields).toEqual(['county', 'zip'])
    s = docReducer(s, { type: 'clearLater', names: ['county'] })
    expect(s.doc?.laterFields).toEqual(['zip'])
  })

  it('does not count marks as a change to the file', () => {
    let s = opened()
    s = docReducer(s, { type: 'markAsked', boxes: [{ name: 'county', label: 'County' }] })
    s = docReducer(s, { type: 'markLater', names: ['county'] })
    expect(s.dirty).toBe(false)
  })

  it('drops the later mark once the box gets an answer, but not for an empty one', () => {
    let s = opened()
    s = docReducer(s, { type: 'markLater', names: ['county', 'zip', 'kids'] })
    s = docReducer(s, { type: 'setField', name: 'county', value: '' })
    expect(s.doc?.laterFields).toEqual(['county', 'zip', 'kids'])
    s = docReducer(s, { type: 'setField', name: 'county', value: 'Mercer' })
    s = docReducer(s, { type: 'setFields', values: { zip: '08601', kids: '  ' } })
    expect(s.doc?.laterFields).toEqual(['kids'])
    s = docReducer(s, { type: 'setFields', values: { kids: false } })
    expect(s.doc?.laterFields).toEqual([])
  })

  it('ignores marks with no document open', () => {
    expect(docReducer(initialState, { type: 'markLater', names: ['a'] })).toBe(initialState)
  })
})
