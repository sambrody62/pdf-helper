// In-memory stand-in for signatureDb.ts, used by tests (jsdom has no IndexedDB).
import type { NewSignature, SavedSignature } from './types'

let rows: SavedSignature[] = []
let counter = 0
let failAdds = false

export function resetMemoryDb(initial: SavedSignature[] = []) {
  rows = initial.map(r => ({ ...r }))
  counter = 0
  failAdds = false
}

/** Make every add fail, like a full or broken database. */
export const failMemoryAdds = () => { failAdds = true }

export const memoryRows = () => rows

export async function listSignatures(): Promise<SavedSignature[]> {
  return rows.map(r => ({ ...r }))
}

export async function addSignature(sig: NewSignature): Promise<SavedSignature> {
  if (failAdds) throw new Error('disk full')
  const saved = { ...sig, id: `mem-${++counter}` }
  rows.push(saved)
  return { ...saved }
}

export async function renameSignature(id: string, name: string): Promise<void> {
  rows = rows.map(r => (r.id === id ? { ...r, name } : r))
}

export async function deleteSignature(id: string): Promise<void> {
  rows = rows.filter(r => r.id !== id)
}
