import type { DetailKind } from '../../shared/detailKinds'
import { matchDetails } from '../../shared/matchDetails'
import { hasDetails, loadDetails } from '../../shared/myDetails'
import type { AiField } from './describeFields'
import type { Suggestion } from './fillRows'

const PRIVATE = new Set<DetailKind>(['ssn', 'ein', 'license'])

/**
 * Her saved details matched to the form's boxes, on this device with no AI. A guess (today's date, her age,
 * a bare "Address") is marked `check`. A date to sign by is left for the date question, which asks it.
 * `twoPeople`: some boxes could be hers or someone else's, so they were left out.
 */
export function detailRows(fields: AiField[]): { rows: Suggestion[]; twoPeople: boolean } {
  const details = loadDetails()
  if (!hasDetails(details)) return { rows: [], twoPeople: false }
  const { proposals, twoPeople } = matchDetails(fields, details)
  const byName = new Map(fields.map(f => [f.name, f]))
  const rows = proposals.flatMap((p): Suggestion[] => {
    const field = byName.get(p.name)
    if (!field || p.kind === 'today') return []
    const source = PRIVATE.has(p.kind) ? { kind: 'details' as const, private: true as const } : { kind: 'details' as const }
    return [{ field, value: p.value, use: true, local: true, source, ...(p.confidence === 'check' ? { check: true } : {}) }]
  })
  return { rows, twoPeople }
}
