import type { AiField } from './describeFields'
import type { Question } from './fillClient'

/** The questions for one section of the form. `title` is the section's heading, when it has one. */
export interface Part { title?: string; questions: Question[] }

/**
 * Questions grouped by section, in the form's reading order: page, then where the
 * box comes in the form's list of boxes (which follows the page from top to bottom).
 * A question's section is the one the service gave, or else its first box's.
 */
export function toParts(questions: Question[], fields: AiField[]): Part[] {
  const at = new Map(fields.map((f, i) => [f.name, i]))
  const first = (q: Question) => Math.min(...q.fields.map(n => at.get(n) ?? Infinity))
  const key = (q: Question) => {
    const i = first(q)
    return [fields[i]?.page ?? Infinity, i]
  }
  const sorted = [...questions].sort((a, b) => {
    const [pa, ia] = key(a)
    const [pb, ib] = key(b)
    return pa - pb || ia - ib || 0
  })
  const parts = new Map<string, Part>()
  for (const q of sorted) {
    const title = q.section?.trim() || fields[first(q)]?.section || ''
    const part = parts.get(title) ?? { ...(title ? { title } : {}), questions: [] }
    part.questions.push(q)
    parts.set(title, part)
  }
  return [...parts.values()]
}
