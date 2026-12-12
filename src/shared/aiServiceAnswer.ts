import { readFillAnswer } from './aiFillAnswer'
import { answerable, fieldId, type FillField } from './aiFillPrompt'
import { excerptId, factId, INSTRUCTIONS_SOURCE, type FillExcerpt, type FillFact } from './aiServiceFill'
import type { FieldValues } from './types'

/** A question for a fact the form needs. `fields` are box names. */
export interface ServiceQuestion {
  id: string; text: string; fields: string[]; help: string; researchable: boolean
  /** For a researchable question: a web search with public details only (place or office names). */
  search?: string
  /** The form section of the question's first box. */
  section?: string
  /** A required choice: the options she picks from, shown as buttons. Two or more when set. */
  choices?: string[]
}

/** What /v1/fill sends back. A source is 'details', 'answer', 'instructions', or the client's fact or excerpt id. */
export interface ServiceFillResult {
  values: FieldValues
  sources: Record<string, string>
  unsure: string[]
  questions: ServiceQuestion[]
}

export const MAX_QUESTIONS = 5
export const MAX_CHOICES = 8
const CHOICE_LENGTH = 100

/** Plain, different choices (at most 8 short ones); none unless there are two to pick from. */
export function cleanChoices(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined
  const words = v.filter((c): c is string => typeof c === 'string').map(c => c.trim().slice(0, CHOICE_LENGTH)).filter(Boolean)
  const list = [...new Set(words)].slice(0, MAX_CHOICES)
  return list.length >= 2 ? list : undefined
}

type Raw = { answers?: unknown; questions?: unknown }
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const NAMED = new Set(['details', 'answer', INSTRUCTIONS_SOURCE])

function readSources(raw: Raw, fields: FillField[], facts: FillFact[], excerpts: FillExcerpt[], values: FieldValues) {
  const byId = new Map(answerable(fields).map((f, i) => [fieldId(i), f.name]))
  const clientIds = new Map([
    ...facts.map((f, i) => [factId(i), f.id] as const),
    ...excerpts.map((x, i) => [excerptId(i), x.id] as const),
  ])
  const sources: Record<string, string> = {}
  for (const a of Array.isArray(raw.answers) ? raw.answers : []) {
    const name = byId.get(str(a?.id))
    const src = str(a?.source)
    if (!name || !(name in values)) continue
    const mapped = NAMED.has(src) ? src : clientIds.get(src)
    if (mapped) sources[name] = mapped
  }
  return sources
}

function readQuestions(raw: Raw, fields: FillField[]): ServiceQuestion[] {
  const byId = new Map(answerable(fields).map((f, i) => [fieldId(i), f]))
  const list = Array.isArray(raw.questions) ? raw.questions : []
  const out: ServiceQuestion[] = []
  for (const q of list) {
    const text = str(q?.text).trim()
    if (!text || out.length >= MAX_QUESTIONS) continue
    const boxes = Array.isArray(q.boxes) ? q.boxes : []
    const found = boxes.map((b: unknown) => byId.get(str(b))).filter((f: FillField | undefined): f is FillField => !!f)
    const researchable = q.researchable === true
    const search = researchable ? str(q.search).trim() : ''
    const section = found[0]?.section?.trim()
    const choices = cleanChoices(q.choices)
    out.push({
      id: `q${out.length + 1}`, text, fields: [...new Set<string>(found.map((f: FillField) => f.name))], help: str(q.help).trim(), researchable,
      ...(search ? { search } : {}),
      ...(section ? { section } : {}),
      ...(choices ? { choices } : {}),
    })
  }
  return out
}

/** Read the model's answer to buildServiceFillRequest into box names and client fact and excerpt ids. */
export function readServiceAnswer(raw: unknown, fields: FillField[], facts: FillFact[], excerpts: FillExcerpt[] = []): ServiceFillResult {
  const { values, unsure } = readFillAnswer(raw, fields)
  if (!raw || typeof raw !== 'object') return { values, sources: {}, unsure, questions: [] }
  const r = raw as Raw
  return { values, sources: readSources(r, fields, facts, excerpts, values), unsure, questions: readQuestions(r, fields) }
}
