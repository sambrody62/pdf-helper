import { answerable, fieldId, type FillField } from './aiFillPrompt'
import type { FieldValues } from './types'

/** The model's answer read into the app's values (see FormField) plus the boxes it was unsure of. */
export interface FillAnswer { values: FieldValues; unsure: string[] }

const TICK: Record<string, boolean> = { true: true, yes: true, x: true, checked: true, false: false, no: false }

function cleanOne(f: FillField, raw: string): string | boolean | undefined {
  const v = raw.trim()
  if (f.type === 'text') return v || undefined
  if (f.type === 'checkbox') return TICK[v.toLowerCase()]
  const low = v.toLowerCase()
  const opts = f.options ?? []
  const hit = opts.find(o => o.value === v)
    ?? opts.find(o => o.value.toLowerCase() === low)
    ?? opts.find(o => o.label.toLowerCase() === low)
  return hit?.value
}

const isAnswer = (a: unknown): a is { id: string; value: string } =>
  !!a && typeof a === 'object' && typeof (a as { id?: unknown }).id === 'string'
  && typeof (a as { value?: unknown }).value === 'string'

/** Map ids back to box names, keep only answers that fit their box. */
export function readFillAnswer(raw: unknown, fields: FillField[]): FillAnswer {
  const out: FillAnswer = { values: {}, unsure: [] }
  if (!raw || typeof raw !== 'object') return out
  const { answers, unsure } = raw as { answers?: unknown; unsure?: unknown }
  const byId = new Map(answerable(fields).map((f, i) => [fieldId(i), f]))
  for (const a of Array.isArray(answers) ? answers : []) {
    const f = isAnswer(a) ? byId.get(a.id) : undefined
    if (!f || !isAnswer(a)) continue
    const v = cleanOne(f, a.value)
    if (v !== undefined) out.values[f.name] = v
  }
  for (const id of Array.isArray(unsure) ? unsure : []) {
    const f = typeof id === 'string' ? byId.get(id) : undefined
    if (f && !out.unsure.includes(f.name)) out.unsure.push(f.name)
  }
  return out
}
