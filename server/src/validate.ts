import type { FillField } from '../../src/shared/aiFillPrompt'
import type { FillExcerpt, FillFact, FormInstruction, GivenAnswer, ServiceFillInput } from '../../src/shared/aiServiceFill'
import { ServiceError } from './env'

export const LIMITS = {
  fields: 600, facts: 300, answers: 50, details: 200, options: 300,
  text: 2000, factText: 1000, title: 200,
  docText: 200_000, images: 8, imageBytes: 1_500_000,
  question: 500, context: 1000,
  instructions: 40, instructionText: 1500, excerpts: 20, excerptText: 800,
}

const bad = (): never => { throw new ServiceError('bad_request') }
const tooBig = (): never => { throw new ServiceError('too_big') }

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)

function str(v: unknown, max: number, optional = false): string | undefined {
  if (v === undefined && optional) return undefined
  if (typeof v !== 'string') return bad()
  return v.length > max ? bad() : v
}

function list(v: unknown, max: number): unknown[] {
  if (!Array.isArray(v)) return bad()
  return v.length > max ? tooBig() : v
}

const TYPES = new Set(['text', 'checkbox', 'radio', 'choice'])

function field(v: unknown): FillField {
  if (!isObj(v) || !TYPES.has(v.type as string) || typeof v.page !== 'number') return bad()
  const options = v.options === undefined ? undefined : list(v.options, LIMITS.options).map(o =>
    isObj(o) ? { value: str(o.value, LIMITS.text)!, label: str(o.label, LIMITS.text)! } : bad())
  return {
    name: str(v.name, LIMITS.text)!,
    type: v.type as FillField['type'],
    page: v.page,
    label: str(v.label, LIMITS.text, true),
    section: str(v.section, LIMITS.text, true),
    row: str(v.row, LIMITS.text, true),
    readOnly: v.readOnly === true || undefined,
    options,
  }
}

function details(v: unknown): Record<string, string> {
  if (!isObj(v)) return bad()
  const entries = Object.entries(v)
  if (entries.length > LIMITS.details) tooBig()
  return Object.fromEntries(entries.map(([k, val]) => [str(k, LIMITS.title)!, str(val, LIMITS.text)!]))
}

const fact = (v: unknown): FillFact => isObj(v)
  ? { id: str(v.id, 100)!, text: str(v.text, LIMITS.factText)!, source: str(v.source, LIMITS.title)! }
  : bad()

const given = (v: unknown): GivenAnswer => isObj(v)
  ? { question: str(v.question, LIMITS.text)!, answer: str(v.answer, LIMITS.text)! }
  : bad()

/** An optional 1-based page number. */
function page(v: unknown): { page?: number } {
  if (v === undefined) return {}
  return Number.isInteger(v) && (v as number) >= 1 ? { page: v as number } : bad()
}

/** An optional mark that a passage is a note the person typed. */
function kind(v: unknown): { kind?: 'note' } {
  if (v === undefined) return {}
  return v === 'note' ? { kind: 'note' } : bad()
}

const instruction = (v: unknown): FormInstruction => isObj(v)
  ? { title: str(v.title, LIMITS.title)!, text: str(v.text, LIMITS.instructionText)!, ...page(v.page), ...kind(v.kind) }
  : bad()

const excerpt = (v: unknown): FillExcerpt => isObj(v)
  ? { id: str(v.id, 100)!, text: str(v.text, LIMITS.excerptText)!, source: str(v.source, LIMITS.title)!, ...page(v.page) }
  : bad()

export function readFillBody(b: unknown): ServiceFillInput {
  if (!isObj(b)) return bad()
  const fields = list(b.fields, LIMITS.fields).map(field)
  if (!fields.some(f => !f.readOnly)) bad()
  return {
    fields,
    details: details(b.details ?? {}),
    facts: list(b.facts ?? [], LIMITS.facts).map(fact),
    answers: list(b.answers ?? [], LIMITS.answers).map(given),
    instructions: list(b.instructions ?? [], LIMITS.instructions).map(instruction),
    excerpts: list(b.excerpts ?? [], LIMITS.excerpts).map(excerpt),
  }
}

export interface ExtractBody { title: string; text?: string; images: string[] }

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

function image(v: unknown): string {
  if (typeof v !== 'string') return bad()
  if (Math.floor(v.length * 3 / 4) > LIMITS.imageBytes) tooBig()
  return BASE64.test(v) ? v : bad()
}

export function readExtractBody(b: unknown): ExtractBody {
  if (!isObj(b)) return bad()
  const title = str(b.title, LIMITS.title)!
  const text = b.text === undefined ? undefined : typeof b.text === 'string' && b.text.length > LIMITS.docText ? tooBig() : str(b.text, LIMITS.docText)
  const images = list(b.images ?? [], LIMITS.images).map(image)
  if (!text?.trim() && !images.length) bad()
  return { title, text: text?.trim() ? text : undefined, images }
}

export interface ResearchBody { question: string; context?: string }

export function readResearchBody(b: unknown): ResearchBody {
  if (!isObj(b)) return bad()
  const question = str(b.question, LIMITS.question)!.trim()
  if (!question) bad()
  const context = str(b.context, LIMITS.context, true)?.trim()
  return { question, context: context || undefined }
}

/** A line found in the photo: its id and the writing space over it, as fractions of the page from the top left. */
export interface PageLine { id: string; x: number; y: number; w: number; h: number }
export interface ReadPageBody { image: string; lines: PageLine[] }

/** 150 lines read back in well under the reply's 12,000 tokens, so a crowded page is never cut off (and billed for nothing). */
export const PAGE_LIMITS = { lines: 150 }
const LINE_ID = /^\d{1,4}$/

const fraction = (v: unknown): number => (typeof v === 'number' && v >= 0 && v <= 1 ? v : bad())

function pageLine(v: unknown): PageLine {
  if (!isObj(v)) return bad()
  const id = typeof v.id === 'string' && LINE_ID.test(v.id) ? v.id : bad()
  return { id, x: fraction(v.x), y: fraction(v.y), w: fraction(v.w), h: fraction(v.h) }
}

export function readReadPageBody(b: unknown): ReadPageBody {
  if (!isObj(b)) return bad()
  const picture = image(b.image)
  const lines = list(b.lines, PAGE_LIMITS.lines).map(pageLine)
  if (!lines.length || new Set(lines.map(l => l.id)).size !== lines.length) bad()
  return { image: picture, lines }
}
