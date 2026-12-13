import type { SignLine } from './blankLines'
import { useDoc } from './DocContext'
import { hasValue } from './docReducer'
import { focusBox } from './focusBox'
import { herDates, signBoxes, signDateEmpty } from './signDateBoxes'
import type { AskedBox, FormField, OpenDoc } from './types'
import { useFormFields, useSignLines } from './useFormFields'

/** A box still empty; `check` when it holds a suggestion she hasn't kept yet. */
export interface EmptyBox extends AskedBox { check?: boolean }

/**
 * Boxes the AI asked about, she left for later, or that hold a suggestion waiting for her check
 * (nothing is saved until she keeps it), that still have no answer; then the signature and date boxes
 * not done yet ("Signature", "Date"). `fields` name the boxes and their pages; `lines` are the lines to sign on.
 */
export function stillEmpty(doc: OpenDoc, fields: FormField[] = [], lines: SignLine[] = []): EmptyBox[] {
  // Her signature and date boxes get their own rows; any other date she put off or was asked about stays a row of its own.
  const signDate = new Set([...signBoxes(fields, lines), ...herDates(fields, lines, () => true).map(d => d.field)].map(b => b.name))
  const named = new Set(doc.askedFields.map(b => b.name))
  const box = (name: string): AskedBox => {
    const f = fields.find(x => x.name === name)
    const pageId = f && doc.pages.find(p => p.source === f.source)?.id
    return { name, label: f?.label ?? name, ...(pageId ? { pageId } : {}) }
  }
  const later = doc.laterFields.filter(n => !named.has(n))
  const waiting = Object.keys(doc.status).filter(n => doc.status[n].kind === 'review' && !named.has(n) && !later.includes(n))
  const rest = [...doc.askedFields, ...[...later, ...waiting].map(box)]
    .filter(b => !signDate.has(b.name) && !hasValue(doc.fields[b.name]))
  return [...rest, ...signDateEmpty(doc, fields, lines)]
    .map(b => (doc.status[b.name]?.kind === 'review' ? { ...b, check: true } : b))
}

/** The open form's boxes still empty, with its signature and date boxes. */
export function useStillEmpty(): EmptyBox[] {
  const doc = useDoc().state.doc
  const fields = useFormFields()
  const lines = useSignLines()
  return doc ? stillEmpty(doc, fields ?? [], lines ?? []) : []
}

/** Scroll to the box and put the cursor in it, once the panel that covered it has closed. */
export function jumpTo(box: AskedBox) {
  setTimeout(() => {
    focusBox(box.name, box.pageId)
    document.querySelector<HTMLElement>(`[data-field="${box.name.replace(/["\\]/g, '\\$&')}"]`)?.focus()
  }, 0)
}
