import type { Fact, StoredDocument } from './factStore'

const APP = 'pdf-helper-documents'
const VERSION = 1
const BAD = "This file isn't a documents backup. Pick the .json file you saved with \"Back up my documents\"."

interface SavedDoc { id: string; title: string; addedAt: string; kind: 'pdf' | 'image'; type: string; data: string }

export type FactBackupResult =
  | { ok: true; documents: StoredDocument[]; facts: Fact[] }
  | { ok: false; message: string }

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}

function fromBase64(data: string, type: string): Blob {
  const text = atob(data)
  const bytes = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i)
  return new Blob([bytes], { type })
}

/** The text of a backup file: documents (files included, so it can be big) and facts. */
export async function makeFactBackup(documents: StoredDocument[], facts: Fact[]): Promise<string> {
  const saved: SavedDoc[] = []
  for (const { id, title, addedAt, kind, blob } of documents) {
    saved.push({ id, title, addedAt, kind, type: blob.type, data: await toBase64(blob) })
  }
  return JSON.stringify({ app: APP, version: VERSION, documents: saved, facts })
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

function isSavedDoc(v: unknown): v is SavedDoc {
  return isRecord(v) && typeof v.id === 'string' && typeof v.title === 'string' && typeof v.addedAt === 'string'
    && (v.kind === 'pdf' || v.kind === 'image') && typeof v.type === 'string' && typeof v.data === 'string'
}

function isFact(v: unknown): v is Fact {
  return isRecord(v) && typeof v.id === 'string' && (v.docId === null || typeof v.docId === 'string')
    && typeof v.text === 'string' && typeof v.source === 'string' && typeof v.edited === 'boolean'
    && (v.page === undefined || typeof v.page === 'number')
}

function cleanFact({ id, docId, text, page, source, edited }: Fact): Fact {
  return page === undefined ? { id, docId, text, source, edited } : { id, docId, text, page, source, edited }
}

/** Read a backup file's text, checking every document and fact in it. */
export function readFactBackup(text: string): FactBackupResult {
  try {
    const b = JSON.parse(text) as unknown
    if (!isRecord(b) || b.app !== APP || !Array.isArray(b.documents) || !Array.isArray(b.facts)
      || !b.documents.every(isSavedDoc) || !b.facts.every(isFact)) return { ok: false, message: BAD }
    const documents = b.documents.map(({ id, title, addedAt, kind, type, data }) =>
      ({ id, title, addedAt, kind, blob: fromBase64(data, type) }))
    return { ok: true, documents, facts: b.facts.map(cleanFact) }
  } catch {
    // Not JSON, or a file's data isn't base64.
    return { ok: false, message: BAD }
  }
}
