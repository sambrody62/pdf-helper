// Undo for the last Fill: what each box was before Fill wrote to it, so Undo can put it back.
import type { FieldStatus, Source } from './fieldStatus'
import type { AskedBox, OpenDoc } from './types'

/** A box as it was before the last Fill first wrote to it, and the status Fill last gave it. */
export interface FillBox {
  /** Its answer before the Fill; missing when it had none. */
  value?: string | boolean
  status?: FieldStatus
  /** It was left for later before the Fill answered it. */
  later: boolean
  /** While the box still has this very status, she hasn't touched it since. */
  wrote: Exclude<FieldStatus, { kind: 'typed' }>
}

/** The last Fill, from the moment she pressed Fill: the asked marks before it and every box it wrote. */
export interface FillJournal {
  /** Which Fill this is: an Undo for any other Fill does nothing. */
  id: string
  asked: AskedBox[]
  boxes: Record<string, FillBox>
  /** Whether the file had unsaved changes when the Fill began. */
  dirty: boolean
  /** She changed the file since the Fill began (or it wrote her own replies in), so Undo leaves it unsaved. */
  touched: boolean
}

export const beginFill = (doc: OpenDoc, id: string, dirty: boolean): FillJournal =>
  ({ id, asked: doc.askedFields, boxes: {}, dirty, touched: false })

/** An answer from her own reply ("You told us this") is hers: Undo never takes it back. */
export const isHers = (source: Source): boolean => source.kind === 'answer'

/** True when the last Fill wrote or suggested something Undo can take back. */
export const canUndoFill = (journal: FillJournal | undefined): boolean => !!journal && Object.keys(journal.boxes).length > 0

/** The journal after a Fill write turned `before` into `after`. A box keeps how it was before its first write. */
export function recordFill(journal: FillJournal, before: OpenDoc, after: OpenDoc): FillJournal {
  if (after === before) return journal
  const boxes = { ...journal.boxes }
  let touched = journal.touched
  for (const [name, wrote] of Object.entries(after.status)) {
    if (wrote === before.status[name] || wrote.kind === 'typed') continue
    if (isHers(wrote.source)) {
      touched ||= wrote.kind === 'filled'
      continue
    }
    const was = before.fields[name]
    const prior = boxes[name] ?? {
      ...(was === undefined ? {} : { value: was }),
      ...(before.status[name] ? { status: before.status[name] } : {}),
      later: before.laterFields.includes(name),
    }
    boxes[name] = { ...prior, wrote }
  }
  return { ...journal, boxes, touched }
}

/**
 * The document with the last Fill taken back: each box it wrote goes back to how it was, unless she typed,
 * emptied or accepted it since. Asked marks go back to before the Fill. `changed`: an answer left the file.
 */
export function undoFill(doc: OpenDoc, journal: FillJournal): { doc: OpenDoc; changed: boolean } {
  const fields = { ...doc.fields }
  const status = { ...doc.status }
  const later = new Set(doc.laterFields)
  let changed = false
  for (const [name, box] of Object.entries(journal.boxes)) {
    if (doc.status[name] !== box.wrote) continue
    if (box.wrote.kind === 'filled') changed = true
    if (box.value === undefined) delete fields[name]
    else fields[name] = box.value
    if (box.status) status[name] = box.status
    else delete status[name]
    if (box.later) later.add(name)
  }
  return { doc: { ...doc, fields, status, askedFields: journal.asked, laterFields: [...later] }, changed }
}
