import type { DocAction } from '../../shared/docReducer'
import { taken } from '../../shared/docStatus'
import type { SourcedValue } from '../../shared/fieldStatus'
import { loadDetails } from '../../shared/myDetails'
import { putBackPrivate } from '../../shared/privateNumbers'
import type { FieldValues, OpenDoc } from '../../shared/types'
import type { AiField } from './describeFields'
import type { Suggestion } from './fillRows'
import { isSure, type Evidence } from './sureRule'
import { writeInOrder, type Placed } from './writeInOrder'

/** Where rows go: the open document (read fresh each time), the answers saved in the PDF, and its dispatch. */
export interface Target {
  doc: () => OpenDoc | null
  saved: () => FieldValues
  dispatch: (a: DocAction) => void
  signal: AbortSignal
}

const FRESH_MS = 600

/** Marks a box just filled so it wipes in (fill.css `[data-fresh]`). */
function markFresh(name: string) {
  requestAnimationFrame(() => {
    for (const el of document.querySelectorAll<HTMLElement>(`[data-field="${name.replace(/["\\]/g, '\\$&')}"]`)) {
      el.dataset.fresh = ''
      setTimeout(() => { delete el.dataset.fresh }, FRESH_MS)
    }
  })
}

/**
 * Puts rows on the paper. Boxes she typed, or that already have an answer (even one saved in the PDF),
 * are left alone. Her private numbers go back in on this device. Sure rows write in one by one, in the
 * form's order; the rest wait on the paper as suggestions. Gives how many were written and which wait.
 */
export async function applyRows(rows: Suggestion[], ev: Evidence, order: AiField[], to: Target): Promise<{ wrote: number; waiting: string[] }> {
  const doc = to.doc()
  if (!doc) return { wrote: 0, waiting: [] }
  const free = rows.filter(r => !taken(doc, r.field.name, to.saved()))
  const raw: FieldValues = Object.fromEntries(free.map(r => [r.field.name, r.value]))
  const values = putBackPrivate(raw, loadDetails(), free.map(r => r.field))
  const index = new Map(order.map((f, i) => [f.name, i]))
  const sure: Placed[] = []
  const check: SourcedValue[] = []
  for (const r of free) {
    const name = r.field.name
    if (!(name in values)) continue
    const row = { name, value: values[name], source: r.source ?? { kind: 'guess' as const } }
    if (isSure(r, ev)) sure.push({ row, page: r.field.page, order: index.get(name) ?? 0 })
    else check.push(row)
  }
  if (check.length) to.dispatch({ type: 'suggest', rows: check })
  await writeInOrder(sure, to.dispatch, to.signal, markFresh)
  return { wrote: sure.length, waiting: check.map(c => c.name) }
}
