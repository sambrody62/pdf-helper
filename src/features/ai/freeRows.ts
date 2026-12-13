import { useDoc } from '../../shared/DocContext'
import { taken } from '../../shared/docStatus'
import { useFormValues } from '../../shared/useFormFields'
import type { Suggestion } from './fillRows'

/** The rows for boxes filling may touch: a box she typed, or one that already has an answer (even one saved in the PDF), is left out. */
export function useFreeRows(rows: Suggestion[]): Suggestion[] {
  const doc = useDoc().state.doc
  const saved = useFormValues() ?? {}
  return doc ? rows.filter(r => !taken(doc, r.field.name, saved)) : rows
}
