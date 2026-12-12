import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  YOU_TOLD_US, addDocument, addFacts, changeFact, deleteDocument, deleteFact, factsForAi, listDocuments, listFacts,
  listPages, restore, savePages, subscribe,
} from './factStore'
import { memoryTable, resetFactDb } from './factDb.memory.testutil'

vi.mock('./factDb', () => import('./factDb.memory.testutil'))

beforeEach(resetFactDb)

const pdf = () => new Blob(['%PDF'], { type: 'application/pdf' })

describe('documents', () => {
  it('adds and lists documents oldest first', async () => {
    const a = await addDocument({ title: 'Lease', kind: 'pdf', blob: pdf() })
    const b = await addDocument({ title: 'Photo', kind: 'image', blob: new Blob(['x'], { type: 'image/jpeg' }) })
    expect(a.id).not.toBe(b.id)
    expect(a.addedAt <= b.addedAt).toBe(true)
    expect((await listDocuments()).map(d => d.title)).toEqual(['Lease', 'Photo'])
  })

  it('deleting a document deletes its facts too, and keeps the rest', async () => {
    const d = await addDocument({ title: 'Lease', kind: 'pdf', blob: pdf() })
    await addFacts([
      { docId: d.id, text: 'Rent: $900', source: 'Lease', edited: false },
      { docId: null, text: 'I have two kids', source: YOU_TOLD_US, edited: false },
    ])
    await deleteDocument(d.id)
    expect(await listDocuments()).toEqual([])
    expect((await listFacts()).map(f => f.text)).toEqual(['I have two kids'])
  })
})

describe('facts', () => {
  it('keeps facts in the order they were added', async () => {
    await addFacts(['c', 'a', 'b'].map(text => ({ docId: null, text, source: YOU_TOLD_US, edited: false })))
    await addFacts([{ docId: null, text: 'z', source: YOU_TOLD_US, edited: false }])
    expect((await listFacts()).map(f => f.text)).toEqual(['c', 'a', 'b', 'z'])
  })

  it('changing a fact marks it as edited', async () => {
    const [f] = await addFacts([{ docId: 'd1', text: 'Case: 1', page: 2, source: 'Order', edited: false }])
    await changeFact(f.id, 'Case: 12')
    expect(await listFacts()).toEqual([{ ...f, text: 'Case: 12', edited: true }])
  })

  it('deletes one fact', async () => {
    const [f, g] = await addFacts(['a', 'b'].map(text => ({ docId: null, text, source: YOU_TOLD_US, edited: false })))
    await deleteFact(f.id)
    expect((await listFacts()).map(x => x.id)).toEqual([g.id])
  })

  it('turns facts into what the AI service reads', async () => {
    const facts = await addFacts([{ docId: 'd1', text: 'Case: 1', page: 2, source: 'Order', edited: true }])
    expect(factsForAi(facts)).toEqual([{ id: facts[0].id, text: 'Case: 1', source: 'Order' }])
  })
})

describe('subscribe', () => {
  it('tells listeners after every change until they stop listening', async () => {
    const heard = vi.fn()
    const stop = subscribe(heard)
    const [f] = await addFacts([{ docId: null, text: 'a', source: YOU_TOLD_US, edited: false }])
    await changeFact(f.id, 'b')
    expect(heard).toHaveBeenCalledTimes(2)
    stop()
    await deleteFact(f.id)
    expect(heard).toHaveBeenCalledTimes(2)
  })
})

describe('restore', () => {
  it('puts documents and facts back with their own ids, replacing copies already there', async () => {
    const doc = { id: 'd1', title: 'Lease', addedAt: '2026-01-01T00:00:00.000Z', kind: 'pdf' as const, blob: pdf() }
    const fact = { id: 'f1', docId: 'd1', text: 'Rent: $900', source: 'Lease', edited: false }
    await restore([doc], [fact])
    await restore([doc], [fact])
    expect(memoryTable('documents')).toHaveLength(1)
    expect((await listFacts()).map(f => f.id)).toEqual(['f1'])
  })
})

describe('page words', () => {
  it('keeps each page of a paper, sorted, and replaces them when read again', async () => {
    const d = await addDocument({ title: 'Order', kind: 'pdf', blob: pdf() })
    await savePages(d.id, [{ page: 2, text: 'two' }, { page: 1, text: 'one' }, { page: 3, text: 'three' }])
    await savePages(d.id, [{ page: 2, text: 'two again' }, { page: 1, text: 'one again' }])
    expect((await listPages()).map(p => [p.docId, p.page, p.text])).toEqual([[d.id, 1, 'one again'], [d.id, 2, 'two again']])
  })

  it('tells listeners when pages are saved', async () => {
    const heard = vi.fn()
    subscribe(heard)
    await savePages('d1', [{ page: 1, text: 'x' }])
    expect(heard).toHaveBeenCalledTimes(1)
  })

  it('deleting a paper deletes its pages and keeps other papers\' pages', async () => {
    const a = await addDocument({ title: 'A', kind: 'pdf', blob: pdf() })
    const b = await addDocument({ title: 'B', kind: 'pdf', blob: pdf() })
    await savePages(a.id, [{ page: 1, text: 'a' }])
    await savePages(b.id, [{ page: 1, text: 'b' }])
    await deleteDocument(a.id)
    expect((await listPages()).map(p => p.text)).toEqual(['b'])
  })
})
