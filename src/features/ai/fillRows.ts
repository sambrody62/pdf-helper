import type { ServiceExcerpt } from '../../shared/aiService'
import { YOU_TOLD_US, type Fact } from '../../shared/factStore'
import type { AiField } from './describeFields'
import type { FillResult } from './fillClient'

export interface Suggestion {
  field: AiField
  value: string | boolean
  use: boolean
  /** A guess she should look at (today's date, her age, an answer the AI was unsure of). */
  check?: boolean
  /** Where the answer came from, in her words: "My details", "your answer", "the form's instructions", or a paper's title (and page). */
  source?: string
  /** She changed it herself, so a later AI round leaves it alone. */
  edited?: boolean
}

export const FROM_INSTRUCTIONS = "the form's instructions"

/** A passage's paper title, with its page when known: "Court order, page 3". */
function excerptLabel(source: string | undefined, excerpts: ServiceExcerpt[]): string | undefined {
  const x = excerpts.find(e => e.id === source)
  return x && (x.page ? `${x.source}, page ${x.page}` : x.source)
}

/**
 * 'details' → "My details", 'answer' → "your answer", 'instructions' → "the form's instructions",
 * a fact id → where that fact came from, a passage id → its paper and page.
 */
export function sourceLabel(source: string | undefined, facts: Fact[], excerpts: ServiceExcerpt[] = []): string | undefined {
  if (source === 'details') return 'My details'
  if (source === 'instructions') return FROM_INSTRUCTIONS
  const from = source === 'answer' ? YOU_TOLD_US : facts.find(f => f.id === source)?.source
  return from === YOU_TOLD_US ? 'your answer' : from ?? excerptLabel(source, excerpts)
}

/** The AI's newest answers over the old rows, keeping any she changed herself, in the form's order. */
export function mergeRows(old: Suggestion[], result: FillResult, fields: AiField[], facts: Fact[], excerpts: ServiceExcerpt[] = []): Suggestion[] {
  const before = new Map(old.map(r => [r.field.name, r]))
  const rows: Suggestion[] = []
  for (const field of fields) {
    const prev = before.get(field.name)
    const value = result.values[field.name]
    if (prev?.edited || value === undefined) {
      if (prev) rows.push(prev)
      continue
    }
    const source = sourceLabel(result.sources[field.name], facts, excerpts)
    rows.push({ field, value, use: true, ...(source ? { source } : {}), ...(result.unsure.includes(field.name) ? { check: true } : {}) })
  }
  return rows
}
