import { newId } from '../../shared/ids'
import type { NewSignature, SavedSignature } from './types'

// Small raw-IndexedDB wrapper. Signatures never leave this Chromebook.
const DB_NAME = 'pdf-helper'
const STORE = 'signatures'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => { dbPromise = null; reject(req.error) }
  })
  return dbPromise
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(db => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = work(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(req.result)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  }))
}

export async function listSignatures(): Promise<SavedSignature[]> {
  const all = await run<SavedSignature[]>('readonly', s => s.getAll())
  return all.sort((a, b) => a.created.localeCompare(b.created))
}

export async function addSignature(sig: NewSignature): Promise<SavedSignature> {
  const saved: SavedSignature = { ...sig, id: newId() }
  await run('readwrite', s => s.add(saved))
  return saved
}

export async function renameSignature(id: string, name: string): Promise<void> {
  const sig = await run<SavedSignature | undefined>('readonly', s => s.get(id))
  if (!sig) return
  await run('readwrite', s => s.put({ ...sig, name }))
}

export async function deleteSignature(id: string): Promise<void> {
  await run('readwrite', s => s.delete(id))
}
