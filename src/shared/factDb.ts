// Small raw-IndexedDB wrapper for "My documents". Papers never leave this computer.
// Its own database, so it never has to share version numbers with the signatures one.
const DB_NAME = 'pdf-helper-documents'

export type FactStoreName = 'documents' | 'facts' | 'pages' | 'formNotes'

/** 1: documents, facts. 2: adds pages (each paper's words) and formNotes (a form's instructions). */
export const DB_VERSION = 2
const STORES: FactStoreName[] = ['documents', 'facts', 'pages', 'formNotes']

/** Make the stores this computer doesn't have yet. Saved rows in the others are kept. */
export function upgradeStores(db: IDBDatabase): void {
  for (const name of STORES) {
    if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' })
  }
}

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => upgradeStores(req.result)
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
