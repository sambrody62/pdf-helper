import type { DocAction } from '../../shared/docReducer'
import { taken } from '../../shared/docStatus'
import type { SourcedValue } from '../../shared/fieldStatus'
import { isHers } from '../../shared/fillUndo'
import { loadDetails } from '../../shared/myDetails'
import { putBackPrivate } from '../../shared/privateNumbers'
import type { FieldValues, OpenDoc } from '../../shared/types'
import type { AiField } from './describeFields'
import type { Suggestion } from './fillRows'
import { isSure, type Evidence } from './sureRule'
import { inReadingOrder, lessMotion, writeInOrder, type Placed } from './writeInOrder'

/** Where rows go: the open document (read fresh each time), the answers saved in the PDF, and its dispatch. */
export interface Target {
  doc: () => OpenDoc | null
  saved: () => FieldValues
  dispatch: (a: DocAction) => void
  signal: AbortSignal
}

export interface Applied { wrote: number; waiting: string[]; undoable: number }

const FRESH_MS = 600

const boxEl = (name: string) => document.querySelector<HTMLElement>(`[data-field="${name.replace(/["\\]/g, '\\$&')}"]`)

/** Brings a box into view (or its page, when the box isn't drawn yet), at once when she asked for less motion. */
function reveal(name: string, pageId: string | undefined) {
  const behavior = lessMotion() ? 'auto' : 'smooth'
  const el = boxEl(name) ?? (pageId ? document.getElementById(`page-${pageId}`) : null)
  el?.scrollIntoView?.({ block: 'center', behavior })
}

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
 * form's order (`show`: the first is brought into view); then the rest wait on the paper as suggestions.
 * Gives how many were written, which wait, and how many of both Undo could take back (not her own replies).
 */
export async function applyRows(rows: Suggestion[], ev: Evidence, order: AiField[], to: Target, show = false): Promise<Applied> {
  const doc = to.doc()
  if (!doc) return { wrote: 0, waiting: [], undoable: 0 }
  const free = rows.filter(r => !taken(doc, r.field.name, to.saved()))
  const raw: FieldValues = Object.fromEntries(free.map(r => [r.field.name, r.value]))
  // All the form's boxes, so a number split over parts she partly typed still splits right.
  const values = putBackPrivate(raw, loadDetails(), order)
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
  const first = inReadingOrder(sure)[0]
  const page = first && order.find(f => f.name === first.name)?.page
  if (show && first) reveal(first.name, page ? doc.pages[page - 1]?.id : undefined)
  await writeInOrder(sure, to.dispatch, to.signal, markFresh)
  if (check.length && !to.signal.aborted) to.dispatch({ type: 'suggest', rows: check })
  const undoable = [...sure.map(p => p.row), ...check].filter(r => !isHers(r.source)).length
  return { wrote: sure.length, waiting: check.map(c => c.name), undoable }
}
