// Small raw-IndexedDB wrapper for "My documents". Papers never leave this Chromebook.
// Its own database, so it never has to share version numbers with the signatures one.
const DB_NAME = 'pdf-helper-documents'

export type FactStoreName = 'documents' | 'facts'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('documents', { keyPath: 'id' })
      req.result.createObjectStore('facts', { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => { dbPromise = null; reject(req.error) }
  })
  return dbPromise
}

function run<T>(store: FactStoreName, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void) {
  return openDb().then(db => new Promise<T | undefined>((resolve, reject) => {
    const tx = db.transaction(store, mode)
    const req = work(tx.objectStore(store))
    tx.oncomplete = () => resolve(req ? req.result : undefined)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  }))
}

export async function getAll<T>(store: FactStoreName): Promise<T[]> {
  return (await run<T[]>(store, 'readonly', s => s.getAll())) ?? []
}

/** Add or replace rows, all or none. */
export async function putMany(store: FactStoreName, rows: { id: string }[]): Promise<void> {
  await run(store, 'readwrite', s => { for (const r of rows) s.put(r) })
}

export async function deleteMany(store: FactStoreName, ids: string[]): Promise<void> {
  await run(store, 'readwrite', s => { for (const id of ids) s.delete(id) })
}
