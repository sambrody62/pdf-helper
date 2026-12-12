import { describe, expect, it } from 'vitest'
import { DB_VERSION, upgradeStores } from './factDb'

function fakeDb(existing: string[]) {
  const names = new Set(existing)
  const created: string[] = []
  return {
    created,
    db: {
      objectStoreNames: { contains: (n: string) => names.has(n) },
      createObjectStore: (n: string) => { names.add(n); created.push(n) },
    } as unknown as IDBDatabase,
  }
}

describe('database upgrade', () => {
  it('is version 2', () => {
    expect(DB_VERSION).toBe(2)
  })

  it('makes every store on a new computer', () => {
    const { db, created } = fakeDb([])
    upgradeStores(db)
    expect(created).toEqual(['documents', 'facts', 'pages', 'formNotes'])
  })

  it('keeps saved documents and facts when moving up from version 1', () => {
    const { db, created } = fakeDb(['documents', 'facts'])
    upgradeStores(db)
    expect(created).toEqual(['pages', 'formNotes'])
  })
})
