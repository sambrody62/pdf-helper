// How filling, suggesting and accepting change a document's boxes and their status.
import type { FieldStatus, SourcedValue } from './fieldStatus'
import type { FieldValues, OpenDoc } from './types'

export type StatusAction =
  /**
   * Answers backed by her data: written in, except over a box she typed or one that has an answer.
   * `file`: the PDF they were made for (its bytes); ignored when another PDF is open now.
   * `byFill`: written by a Fill run, so Undo for the last Fill can take it back.
   */
  | { type: 'fillSure'; rows: SourcedValue[]; file?: Uint8Array; byFill?: true }
  /** Answers for her to check: shown on the paper, nothing written until she accepts. `file` and `byFill` as for fillSure. */
  | { type: 'suggest'; rows: SourcedValue[]; file?: Uint8Array; byFill?: true }
  | { type: 'accept'; name: string }
  | { type: 'dismiss'; name: string }

/** True when a box has an answer: any tick choice, or words that aren't only spaces. */
export const hasValue = (v: string | boolean | undefined): boolean => typeof v === 'boolean' || (!!v && !!v.trim())

/** New values in the boxes; a box that now has an answer is no longer waiting for later. */
export function withValues(doc: OpenDoc, values: FieldValues, status: Record<string, FieldStatus> = doc.status): OpenDoc {
  const laterFields = doc.laterFields.filter(n => !hasValue(values[n]))
  return { ...doc, fields: { ...doc.fields, ...values }, laterFields, status }
}

/** Values she typed or picked herself: typed, or no status when she emptied the box. */
export function typedValues(doc: OpenDoc, values: FieldValues): OpenDoc {
  const status = { ...doc.status }
  for (const [name, v] of Object.entries(values)) {
    if (hasValue(v)) status[name] = { kind: 'typed' }
    else delete status[name]
  }
  return withValues(doc, values, status)
}

/** An answer saved inside the PDF: words, or a ticked box ("Off" and false are unticked). */
const savedAnswer = (v: string | boolean | undefined) => v === true || (typeof v === 'string' && hasValue(v) && v !== 'Off')

/**
 * A box filling may not touch: she typed it, it already has an answer, or the PDF came with
 * one (`saved`) that she hasn't changed.
 */
export function taken(doc: OpenDoc, name: string, saved: FieldValues = {}): boolean {
  if (doc.status[name]?.kind === 'typed') return true
  return name in doc.fields ? hasValue(doc.fields[name]) : savedAnswer(saved[name])
}

function fillSure(doc: OpenDoc, rows: SourcedValue[]): OpenDoc {
  const free = rows.filter(r => !taken(doc, r.name))
  if (!free.length) return doc
  const values: FieldValues = {}
  const status = { ...doc.status }
  for (const r of free) {
    values[r.name] = r.value
    status[r.name] = { kind: 'filled', source: r.source }
  }
  return withValues(doc, values, status)
}

function suggest(doc: OpenDoc, rows: SourcedValue[]): OpenDoc {
  const free = rows.filter(r => !taken(doc, r.name))
  if (!free.length) return doc
  const status = { ...doc.status }
  for (const r of free) status[r.name] = { kind: 'review', value: r.value, source: r.source }
  return { ...doc, status }
}

/** The document after a status action, and whether the file itself changed. */
export function statusDoc(doc: OpenDoc, action: StatusAction): { doc: OpenDoc; changed: boolean } {
  if ('file' in action && action.file && action.file !== doc.bytes) return { doc, changed: false }
  const pending = 'name' in action ? doc.status[action.name] : undefined
  switch (action.type) {
    case 'fillSure': {
      const next = fillSure(doc, action.rows)
      return { doc: next, changed: next !== doc }
    }
    case 'suggest':
      return { doc: suggest(doc, action.rows), changed: false }
    case 'accept':
      if (pending?.kind !== 'review') return { doc, changed: false }
      return { doc: withValues(doc, { [action.name]: pending.value }, { ...doc.status, [action.name]: { kind: 'filled', source: pending.source } }), changed: true }
    case 'dismiss': {
      if (pending?.kind !== 'review') return { doc, changed: false }
      const status = { ...doc.status }
      delete status[action.name]
      return { doc: { ...doc, status }, changed: false }
    }
  }
}
