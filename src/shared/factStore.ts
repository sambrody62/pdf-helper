// "My documents": saved papers and the facts read from them. Kept on this computer.
// The documents feature changes them; AI fill reads the facts (factsForAi).
import * as db from './factDb'
import type { ServiceFact } from './aiService'

export interface StoredDocument {
  id: string
  title: string
  addedAt: string
  kind: 'pdf' | 'image'
  blob: Blob
}

export interface Fact {
  id: string
  /** The document it came from, or null when she typed it in herself. */
  docId: string | null
  text: string
  /** 1-based page of the document, when known. */
  page?: number
  /** The document's title, or YOU_TOLD_US. */
  source: string
  /** True once she changed the words by hand. */
  edited: boolean
}

/** The words on one page of a saved paper, kept so she can search her papers. */
export interface PageText {
  id: string
  docId: string
  /** 1-based. */
  page: number
  text: string
}

export type NewDocument = Omit<StoredDocument, 'id' | 'addedAt'>
export type NewFact = Omit<Fact, 'id'>

export const YOU_TOLD_US = 'You told us'

const listeners = new Set<() => void>()

/** Hear about every change. Returns a function that stops listening. */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

const changed = () => listeners.forEach(l => l())

// Ids that sort in the order they were made, so lists keep their order.
let seq = 0
const sortableId = () =>
  `${Date.now().toString(36).padStart(9, '0')}-${(seq++).toString(36).padStart(6, '0')}-${crypto.randomUUID().slice(0, 8)}`

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

export async function listDocuments(): Promise<StoredDocument[]> {
  return (await db.getAll<StoredDocument>('documents')).sort((a, b) => a.addedAt.localeCompare(b.addedAt) || byId(a, b))
}

export async function listFacts(): Promise<Fact[]> {
  return (await db.getAll<Fact>('facts')).sort(byId)
}

export async function addDocument(doc: NewDocument): Promise<StoredDocument> {
  const saved: StoredDocument = { ...doc, id: sortableId(), addedAt: new Date().toISOString() }
  await db.putMany('documents', [saved])
  changed()
  return saved
}

const pageIdsOf = async (docId: string) => (await listPages()).filter(p => p.docId === docId).map(p => p.id)

/** Delete a document with every fact and page read from it. */
export async function deleteDocument(id: string): Promise<void> {
  const facts = (await listFacts()).filter(f => f.docId === id)
  await db.deleteMany('facts', facts.map(f => f.id))
  await db.deleteMany('pages', await pageIdsOf(id))
  await db.deleteMany('documents', [id])
  changed()
}

export async function listPages(): Promise<PageText[]> {
  return (await db.getAll<PageText>('pages')).sort((a, b) => a.docId.localeCompare(b.docId) || a.page - b.page)
}

/** Keep a paper's page words, replacing any kept from reading it before. */
export async function savePages(docId: string, pages: { page: number; text: string }[]): Promise<void> {
  await db.deleteMany('pages', await pageIdsOf(docId))
  await db.putMany('pages', pages.map(p => ({ id: `${docId}:${p.page}`, docId, page: p.page, text: p.text })))
  changed()
}

export async function addFacts(facts: NewFact[]): Promise<Fact[]> {
  const saved = facts.map(f => ({ ...f, id: sortableId() }))
  await db.putMany('facts', saved)
  changed()
  return saved
}

export async function changeFact(id: string, text: string): Promise<void> {
  const fact = (await listFacts()).find(f => f.id === id)
  if (!fact) return
  const next: Fact = { ...fact, text, edited: true }
  await db.putMany('facts', [next])
  changed()
}

export async function deleteFact(id: string): Promise<void> {
  await db.deleteMany('facts', [id])
  changed()
}

/** Put backed-up documents and facts back, keeping their ids (so loading twice makes no copies). */
export async function restore(documents: StoredDocument[], facts: Fact[]): Promise<void> {
  await db.putMany('documents', documents)
  await db.putMany('facts', facts)
  changed()
}

/** Facts as the AI service reads them. */
export const factsForAi = (facts: Fact[]): ServiceFact[] => facts.map(({ id, text, source }) => ({ id, text, source }))
