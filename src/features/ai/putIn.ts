import type { DocAction } from '../../shared/docReducer'
import type { SourcedValue } from '../../shared/fieldStatus'
import type { FieldValues } from '../../shared/types'
import type { Suggestion } from './fillRows'

/**
 * "Put these in" for the ticked rows, using `values` (her real numbers already swapped back in):
 * a row she changed goes in as typed by her; a row with a source the AI was sure of is written in,
 * never over a box she typed; anything else waits on the paper for her check.
 */
export function putInActions(rows: Suggestion[], values: FieldValues): DocAction[] {
  const typed: FieldValues = {}
  const sure: SourcedValue[] = []
  const check: SourcedValue[] = []
  for (const r of rows) {
    const name = r.field.name
    if (!r.use || !(name in values)) continue
    const value = values[name]
    if (r.edited) typed[name] = value
    else if (r.source && !r.check) sure.push({ name, value, source: r.source })
    else check.push({ name, value, source: r.source ?? { kind: 'guess' } })
  }
  const out: DocAction[] = []
  if (Object.keys(typed).length) out.push({ type: 'setFields', values: typed })
  if (sure.length) out.push({ type: 'fillSure', rows: sure })
  if (check.length) out.push({ type: 'suggest', rows: check })
  return out
}
