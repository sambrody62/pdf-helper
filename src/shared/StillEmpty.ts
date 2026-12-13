import { hasValue } from './docReducer'
import { focusBox } from './focusBox'
import type { AskedBox, FormField, OpenDoc } from './types'

/** A box still empty; `check` when it holds a suggestion she hasn't kept yet. */
export interface EmptyBox extends AskedBox { check?: boolean }

/**
 * Boxes the AI asked about, she left for later, or that hold a suggestion waiting for her check
 * (nothing is saved until she keeps it), that still have no answer. `fields` name the boxes and their pages.
 */
export function stillEmpty(doc: OpenDoc, fields: FormField[] = []): EmptyBox[] {
  const named = new Set(doc.askedFields.map(b => b.name))
  const box = (name: string): AskedBox => {
    const f = fields.find(x => x.name === name)
    const pageId = f && doc.pages.find(p => p.source === f.source)?.id
    return { name, label: f?.label ?? name, ...(pageId ? { pageId } : {}) }
  }
  const later = doc.laterFields.filter(n => !named.has(n))
  const waiting = Object.keys(doc.status).filter(n => doc.status[n].kind === 'review' && !named.has(n) && !later.includes(n))
  return [...doc.askedFields, ...[...later, ...waiting].map(box)]
    .filter(b => !hasValue(doc.fields[b.name]))
    .map(b => (doc.status[b.name]?.kind === 'review' ? { ...b, check: true } : b))
}

/** Scroll to the box and put the cursor in it, once the panel that covered it has closed. */
export function jumpTo(box: AskedBox) {
  setTimeout(() => {
    focusBox(box.name, box.pageId)
    document.querySelector<HTMLElement>(`[data-field="${box.name.replace(/["\\]/g, '\\$&')}"]`)?.focus()
  }, 0)
}
