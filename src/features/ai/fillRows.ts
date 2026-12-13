import type { ServiceExcerpt } from '../../shared/aiService'
import { YOU_TOLD_US, type Fact } from '../../shared/factStore'
import type { Source } from '../../shared/fieldStatus'
import type { InstructionPassage } from '../../shared/formNotes'
import type { AiField } from './describeFields'
import type { FillResult } from './fillClient'

export interface Suggestion {
  field: AiField
  value: string | boolean
  use: boolean
  /** A guess she should look at (today's date, her age, an answer the AI was unsure of). */
  check?: boolean
  /** Where the answer came from. */
  source?: Source
  /** She changed it herself, so a later AI round leaves it alone. */
  edited?: boolean
  /** Matched from her saved details on this device, not by the AI. */
  local?: boolean
}

/** A passage's paper title, with its page when known. */
function excerptSource(id: string, excerpts: ServiceExcerpt[]): Source | undefined {
  const x = excerpts.find(e => e.id === id)
  return x && { kind: 'paper', title: x.source, ...(x.page ? { page: x.page } : {}) }
}

/** A saved fact: her answer when she told us, else the paper (and page) it came from. */
function factSource(f: Fact): Source {
  return f.source === YOU_TOLD_US ? { kind: 'answer' } : { kind: 'paper', title: f.source, ...(f.page ? { page: f.page } : {}) }
}

/**
 * Where an answer came from: 'details', 'answer', 'instructions' (her note when her notes were all
 * the instructions there were), a fact id, or a passage id.
 */
export function sourceOf(id: string | undefined, facts: Fact[], excerpts: ServiceExcerpt[] = [], instructions: InstructionPassage[] = []): Source | undefined {
  if (!id) return undefined
  if (id === 'details') return { kind: 'details' }
  if (id === 'answer') return { kind: 'answer' }
  if (id === 'instructions') return instructions.length && instructions.every(x => x.kind === 'note') ? { kind: 'note' } : { kind: 'instructions' }
  const f = facts.find(x => x.id === id)
  return f ? factSource(f) : excerptSource(id, excerpts)
}

/** What the AI's source ids point to. */
export interface RowSources { facts: Fact[]; excerpts?: ServiceExcerpt[]; instructions?: InstructionPassage[] }

/** The AI's newest answers over the old rows, keeping any she changed herself, in the form's order. */
export function mergeRows(old: Suggestion[], result: FillResult, fields: AiField[], from: RowSources): Suggestion[] {
  const before = new Map(old.map(r => [r.field.name, r]))
  const rows: Suggestion[] = []
  for (const field of fields) {
    const prev = before.get(field.name)
    const value = result.values[field.name]
    if (prev?.edited || value === undefined) {
      if (prev) rows.push(prev)
      continue
    }
    const source = sourceOf(result.sources[field.name], from.facts, from.excerpts, from.instructions)
    rows.push({ field, value, use: true, ...(source ? { source } : {}), ...(result.unsure.includes(field.name) ? { check: true } : {}) })
  }
  return rows
}
