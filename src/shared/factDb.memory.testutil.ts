// In-memory stand-in for factDb.ts, used by tests (jsdom has no IndexedDB).
import type { FactStoreName } from './factDb'

const tables: Record<FactStoreName, Map<string, { id: string }>> = {
  documents: new Map(), facts: new Map(), pages: new Map(), formNotes: new Map(),
}
let failWrites = false

export function resetFactDb() {
  for (const t of Object.values(tables)) t.clear()
  failWrites = false
}

/** Make every write fail, like a full or broken database. */
export const failFactWrites = () => { failWrites = true }

export const memoryTable = (store: FactStoreName) => [...tables[store].values()]

export async function getAll<T>(store: FactStoreName): Promise<T[]> {
  return [...tables[store].values()].map(r => ({ ...r }) as T)
}

export async function putMany(store: FactStoreName, rows: { id: string }[]): Promise<void> {
  if (failWrites) throw new Error('disk full')
  for (const r of rows) tables[store].set(r.id, { ...r })
}

export async function deleteMany(store: FactStoreName, ids: string[]): Promise<void> {
  if (failWrites) throw new Error('disk full')
  for (const id of ids) tables[store].delete(id)
}
