import { describe, it, expect } from 'vitest'
import { YOU_TOLD_US, type Fact } from '../../shared/factStore'
import { sourceOf } from './fillRows'

const fact = (id: string, source: string, page?: number): Fact => ({ id, docId: source === YOU_TOLD_US ? null : 'd1', text: 'x', source, edited: false, ...(page ? { page } : {}) })
const excerpts = [{ id: 'x1', text: 't', source: 'Court order', page: 3 }, { id: 'x2', text: 't', source: 'Lease' }]
const file = { title: 'W-9 instructions', text: 't', page: 2 }
const note = { title: 'My note', text: 't', kind: 'note' as const }

describe('sourceOf', () => {
  it('names My details', () => {
    expect(sourceOf('details', [])).toEqual({ kind: 'details' })
  })

  it('names the form\'s instructions, or her note when the notes were all there was', () => {
    expect(sourceOf('instructions', [], [], [note, file])).toEqual({ kind: 'instructions' })
    expect(sourceOf('instructions', [], [], [note])).toEqual({ kind: 'note' })
    expect(sourceOf('instructions', [], [], [])).toEqual({ kind: 'instructions' })
  })

  it('names her reply, and a fact she told us, as her answer', () => {
    expect(sourceOf('answer', [])).toEqual({ kind: 'answer' })
    expect(sourceOf('f2', [fact('f2', YOU_TOLD_US)])).toEqual({ kind: 'answer' })
  })

  it('names the paper (and page) a saved fact came from', () => {
    expect(sourceOf('f1', [fact('f1', "Driver's license")])).toEqual({ kind: 'paper', title: "Driver's license" })
    expect(sourceOf('f3', [fact('f3', 'Court judgment', 5)])).toEqual({ kind: 'paper', title: 'Court judgment', page: 5 })
  })

  it('names the paper and page a passage came from', () => {
    expect(sourceOf('x1', [], excerpts)).toEqual({ kind: 'paper', title: 'Court order', page: 3 })
    expect(sourceOf('x2', [], excerpts)).toEqual({ kind: 'paper', title: 'Lease' })
  })

  it('gives nothing for an unknown source', () => {
    expect(sourceOf('x9', [], excerpts)).toBeUndefined()
    expect(sourceOf(undefined, [])).toBeUndefined()
  })
})
