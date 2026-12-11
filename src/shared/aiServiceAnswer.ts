import { readFillAnswer } from './aiFillAnswer'
import { answerable, fieldId, type FillField } from './aiFillPrompt'
import { factId, type FillFact } from './aiServiceFill'
import type { FieldValues } from './types'

/** A question for a fact the form needs. `fields` are box names. */
export interface ServiceQuestion {
  id: string; text: string; fields: string[]; help: string; researchable: boolean
  /** For a researchable question: a web search with public details only (place or office names). */
  search?: string
}

/** What /v1/fill sends back. A source is 'details', 'answer' or the client's fact id. */
export interface ServiceFillResult {
  values: FieldValues
  sources: Record<string, string>
  unsure: string[]
  questions: ServiceQuestion[]
}

export const MAX_QUESTIONS = 5

type Raw = { answers?: unknown; questions?: unknown }
const str = (v: unknown) => (typeof v === 'string' ? v : '')

function readSources(raw: Raw, fields: FillField[], facts: FillFact[], values: FieldValues) {
  const byId = new Map(answerable(fields).map((f, i) => [fieldId(i), f.name]))
  const factIds = new Map(facts.map((f, i) => [factId(i), f.id]))
  const sources: Record<string, string> = {}
  for (const a of Array.isArray(raw.answers) ? raw.answers : []) {
    const name = byId.get(str(a?.id))
    const src = str(a?.source)
    if (!name || !(name in values)) continue
    const mapped = src === 'details' || src === 'answer' ? src : factIds.get(src)
    if (mapped) sources[name] = mapped
  }
  return sources
}

function readQuestions(raw: Raw, fields: FillField[]): ServiceQuestion[] {
  const byId = new Map(answerable(fields).map((f, i) => [fieldId(i), f.name]))
  const list = Array.isArray(raw.questions) ? raw.questions : []
  const out: ServiceQuestion[] = []
  for (const q of list) {
    const text = str(q?.text).trim()
    if (!text || out.length >= MAX_QUESTIONS) continue
    const boxes = Array.isArray(q.boxes) ? q.boxes : []
    const names = boxes.map((b: unknown) => byId.get(str(b))).filter((n: string | undefined): n is string => !!n)
    const researchable = q.researchable === true
    const search = researchable ? str(q.search).trim() : ''
    out.push({
      id: `q${out.length + 1}`, text, fields: [...new Set<string>(names)], help: str(q.help).trim(), researchable,
      ...(search ? { search } : {}),
    })
  }
  return out
}

/** Read the model's answer to buildServiceFillRequest into box names and client fact ids. */
export function readServiceAnswer(raw: unknown, fields: FillField[], facts: FillFact[]): ServiceFillResult {
  const { values, unsure } = readFillAnswer(raw, fields)
  if (!raw || typeof raw !== 'object') return { values, sources: {}, unsure, questions: [] }
  const r = raw as Raw
  return { values, sources: readSources(r, fields, facts, values), unsure, questions: readQuestions(r, fields) }
}
