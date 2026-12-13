import { hasValue } from './docReducer'
import { focusBox } from './focusBox'
import type { AskedBox, OpenDoc } from './types'

/** Boxes the AI asked about, or she left for later, that still have no answer. */
export function stillEmpty(doc: OpenDoc): AskedBox[] {
  const named = new Map(doc.askedFields.map(b => [b.name, b]))
  const later = doc.laterFields.filter(n => !named.has(n)).map(name => ({ name, label: name }))
  return [...doc.askedFields, ...later].filter(b => !hasValue(doc.fields[b.name]))
}

/** Scroll to the box and put the cursor in it, once the panel that covered it has closed. */
export function jumpTo(box: AskedBox) {
  setTimeout(() => {
    focusBox(box.name, box.pageId)
    document.querySelector<HTMLElement>(`[data-field="${box.name.replace(/["\\]/g, '\\$&')}"]`)?.focus()
  }, 0)
}
