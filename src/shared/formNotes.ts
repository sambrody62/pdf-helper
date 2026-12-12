// A form's instructions: its official instructions (PDF or photo), a letter about it, or notes she types.
// Kept on this computer per form, keyed by a SHA-256 of the form's original bytes. AI fill reads them.
import * as db from './factDb'
import { hidePrivate } from './paperRules'

export interface FormNote {
  id: string
  /** SHA-256 (hex) of the form's original bytes. */
  formKey: string
  kind: 'file' | 'note'
  title: string
  /** The file she added (kind 'file'). */
  blob?: Blob
  /** Its words page by page; a typed note is one page. */
  pages: { page: number; text: string }[]
  addedAt: string
}

export type NewFormNote = Omit<FormNote, 'id' | 'addedAt'>

/** One passage for /v1/fill `instructions`; kind 'note' marks a note she typed. */
export interface InstructionPassage { title: string; text: string; page?: number; kind?: 'note' }

/** The service takes at most this many passages, each at most this long. */
export const MAX_INSTRUCTIONS = 40
export const INSTRUCTION_CHARS = 1500

const listeners = new Set<() => void>()

/** Hear about every change to form notes. Returns a function that stops listening. */
export function subscribeFormNotes(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

const changed = () => listeners.forEach(l => l())

export async function formKeyFor(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>)
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export async function listFormNotes(formKey: string): Promise<FormNote[]> {
  return (await db.getAll<FormNote>('formNotes')).filter(n => n.formKey === formKey)
    .sort((a, b) => a.addedAt.localeCompare(b.addedAt) || a.id.localeCompare(b.id))
}

let seq = 0

export async function addFormNote(note: NewFormNote): Promise<FormNote> {
  const id = [Date.now().toString(36).padStart(9, '0'), (seq++).toString(36).padStart(6, '0'), crypto.randomUUID().slice(0, 8)]
    .join('-')
  const saved: FormNote = { ...note, id, addedAt: new Date().toISOString() }
  await db.putMany('formNotes', [saved])
  changed()
  return saved
}

export async function deleteFormNote(id: string): Promise<void> {
  await db.deleteMany('formNotes', [id])
  changed()
}

/** Cut text into pieces no longer than `max`, between words. */
function cut(text: string, max: number): string[] {
  const out: string[] = []
  let piece = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = piece ? `${piece} ${word}` : word
    if (next.length <= max) { piece = next; continue }
    if (piece) out.push(piece)
    piece = word.slice(0, max)
  }
  if (piece) out.push(piece)
  return out
}

/** Passages for the AI: typed notes first, then each file page by page, cut to the service's limits. */
export function instructionPassages(notes: FormNote[], hide: (text: string) => string): InstructionPassage[] {
  const ordered = [...notes.filter(n => n.kind === 'note'), ...notes.filter(n => n.kind === 'file')]
  const out: InstructionPassage[] = []
  for (const n of ordered) {
    for (const p of n.pages) {
      for (const text of cut(hide(p.text), INSTRUCTION_CHARS)) {
        out.push(n.kind === 'note' ? { title: n.title, text, kind: 'note' } : { title: n.title, text, page: p.page })
      }
    }
  }
  return out.slice(0, MAX_INSTRUCTIONS)
}

/**
 * What AI fill sends as `instructions` for this form. `hide` hides private numbers (AI fill passes its
 * hideNumbers so her own numbers become placeholders); by default every SSN is hidden.
 */
export async function instructionsFor(
  formBytes: Uint8Array, hide: (text: string) => string = hidePrivate,
): Promise<InstructionPassage[]> {
  return instructionPassages(await listFormNotes(await formKeyFor(formBytes)), hide)
}
