import { AiServiceError, fillForm, type ServiceAnswer, type ServiceFact, type ServiceQuestion } from '../../shared/aiService'
import { answerable } from '../../shared/aiFillPrompt'
import type { FieldValues } from '../../shared/types'
import type { AiField } from './describeFields'

export type Question = ServiceQuestion

export interface FillInput {
  fields: AiField[]
  details: Record<string, string>
  facts: ServiceFact[]
  answers: ServiceAnswer[]
}

/** The service's answer, checked: only boxes on this form, only values that fit them. */
export interface FillResult {
  values: FieldValues
  /** Per box: 'details', 'answer', or the id of the fact it came from. */
  sources: Record<string, string>
  unsure: string[]
  questions: Question[]
}

const MAX_QUESTIONS = 5

function fitValue(field: AiField, v: unknown): string | boolean | undefined {
  if (typeof v !== 'string' && typeof v !== 'boolean') return undefined
  if (field.type === 'checkbox') return typeof v === 'boolean' ? v : ({ true: true, false: false } as Record<string, boolean>)[v]
  if (!field.options) return v === '' ? undefined : v
  const s = String(v)
  return (field.options.find(o => o.value === s) ?? field.options.find(o => o.label.toLowerCase() === s.toLowerCase()))?.value
}

const isQuestion = (q: unknown): q is Question => {
  const x = q as Partial<Question> | null
  return !!x && typeof x.id === 'string' && typeof x.text === 'string' && !!x.text.trim() && Array.isArray(x.fields)
}

function readQuestions(raw: unknown, known: Set<string>): Question[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(isQuestion).slice(0, MAX_QUESTIONS).map(q => ({
    id: q.id,
    text: q.text.trim(),
    fields: q.fields.filter(f => known.has(f)),
    help: typeof q.help === 'string' ? q.help : '',
    researchable: q.researchable === true,
    ...(q.researchable === true && typeof q.search === 'string' && q.search.trim() ? { search: q.search.trim() } : {}),
  }))
}

function readReply(raw: Partial<FillResult> | null | undefined, fields: AiField[]): FillResult {
  const byName = new Map(answerable(fields).map(f => [f.name, f as AiField]))
  const out: FillResult = { values: {}, sources: {}, unsure: [], questions: [] }
  for (const [name, v] of Object.entries(raw?.values ?? {})) {
    const field = byName.get(name)
    const value = field && fitValue(field, v)
    if (value === undefined) continue
    out.values[name] = value
    const source = raw?.sources?.[name]
    if (typeof source === 'string') out.sources[name] = source
  }
  out.unsure = (Array.isArray(raw?.unsure) ? raw.unsure : []).filter(n => byName.has(n))
  out.questions = readQuestions(raw?.questions, new Set(byName.keys()))
  return out
}

/** Ask the hosted AI to fill the form. Throws AiServiceError (see plainError). */
export async function askForFill(input: FillInput, signal?: AbortSignal): Promise<FillResult> {
  const raw = await fillForm({ fields: input.fields, details: input.details, facts: input.facts, answers: input.answers }, { signal })
  return readReply(raw, input.fields)
}

const FAILED = "The AI couldn't fill this form right now. Wait a minute and try again."

/** A plain sentence for a failed AI call, and whether trying again can help. */
export function plainError(e: unknown): { text: string; canRetry: boolean } {
  const code = e instanceof AiServiceError ? e.code : ''
  if (code === 'cap') return { text: 'The AI has done all it can for today. Try again tomorrow, or use "Fill my details".', canRetry: false }
  if (code === 'busy') return { text: 'The AI is busy. Wait a minute and try again.', canRetry: true }
  if (code === 'too_big') return { text: 'This form is too big for the AI. Fill it in yourself, or use Type text.', canRetry: false }
  if (code === 'offline') return { text: "You're not connected to the internet. Connect, then try again.", canRetry: true }
  return { text: FAILED, canRetry: true }
}
