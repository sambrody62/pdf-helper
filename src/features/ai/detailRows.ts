import { matchDetails } from '../../shared/matchDetails'
import { hasDetails, loadDetails } from '../../shared/myDetails'
import type { AiField } from './describeFields'
import type { Suggestion } from './fillRows'

/**
 * Her saved details matched to the form's boxes, on this device with no AI. A guess (today's date, her age,
 * a bare "Address") is marked `check`. `twoPeople`: some boxes could be hers or someone else's, so they were left out.
 */
export function detailRows(fields: AiField[]): { rows: Suggestion[]; twoPeople: boolean } {
  const details = loadDetails()
  if (!hasDetails(details)) return { rows: [], twoPeople: false }
  const { proposals, twoPeople } = matchDetails(fields, details)
  const byName = new Map(fields.map(f => [f.name, f]))
  const rows = proposals.flatMap((p): Suggestion[] => {
    const field = byName.get(p.name)
    return field ? [{ field, value: p.value, use: true, local: true, source: { kind: 'details' }, ...(p.confidence === 'check' ? { check: true } : {}) }] : []
  })
  return { rows, twoPeople }
}
