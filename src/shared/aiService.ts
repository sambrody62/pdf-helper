// Client for the hosted AI service (Cloudflare Worker). See docs/SPEC_AI.md "AI service".
// Private numbers never go in a request: callers send placeholders like "[SSN]".
import { isBoxRead, isLineRead, type ReadPageLine, type ReadPageReply } from './photoRead'

/** A form box as the service sees it (same shape as features/ai AiField). */
export interface ServiceField {
  name: string
  type: 'text' | 'checkbox' | 'radio' | 'choice'
  label?: string
  section?: string
  row?: string
  options?: { value: string; label: string }[]
  page: number
  readOnly?: boolean
}

export interface ServiceFact { id: string; text: string; source: string }
export interface ServiceAnswer { question: string; answer: string }

/** A passage of the form's own instructions, or (kind 'note') a note she typed about this form. */
export interface ServiceInstruction { title: string; text: string; page?: number; kind?: 'note' }
/** A short passage found in her papers on this device. Private numbers are already hidden. */
export interface ServiceExcerpt { id: string; text: string; source: string; page?: number }

export interface FillRequest {
  fields: ServiceField[]
  details: Record<string, string>
  facts: ServiceFact[]
  answers: ServiceAnswer[]
  /** At most 40, each at most 1500 characters. */
  instructions?: ServiceInstruction[]
  /** At most 20, each at most 800 characters. */
  excerpts?: ServiceExcerpt[]
}

export interface ServiceQuestion {
  id: string; text: string; fields: string[]; help: string; researchable: boolean
  /** For a researchable question: a web search with public details only (place or office names). */
  search?: string
  /** The section of the form its first box is in. */
  section?: string
  /** A required choice: the options she picks from, shown as big buttons. */
  choices?: string[]
}

export interface FillResponse {
  values: Record<string, string | boolean>
  /** Per box: 'details', 'answer', 'instructions', a fact id or an excerpt id. */
  sources: Record<string, string>
  unsure: string[]
  questions: ServiceQuestion[]
}

export interface ExtractRequest { title: string; text?: string; images?: string[] }
export interface ExtractResponse {
  facts: { text: string; page?: number }[]
  /** Words of each picture page (only when pictures were sent), private numbers already replaced. */
  pages?: { page: number; text: string }[]
}

/** One photo page: its picture (base64 JPEG, numbers marked on its lines) and those lines. */
export interface ReadPageRequest { image: string; lines: ReadPageLine[] }

export interface ResearchRequest { question: string; context?: string }
export interface ResearchResponse { answer: string; sources: { title: string; url: string }[] }

export type AiErrorCode =
  | 'code' | 'cap' | 'busy' | 'too_big' | 'bad_request' | 'upstream' | 'offline' | 'not_set_up' | 'cancelled'

const MESSAGES: Record<AiErrorCode, string> = {
  code: 'The AI needs the access code. Type it in to keep going.',
  cap: 'The AI has done enough for today. Try again tomorrow, or fill it in yourself.',
  busy: 'The AI is busy right now. Wait a minute and try again.',
  too_big: 'This is too big for the AI. Try fewer pages, or type it in yourself.',
  bad_request: "The AI couldn't do that. Wait a minute and try again.",
  upstream: "The AI couldn't do that right now. Wait a minute and try again.",
  offline: "We couldn't reach the AI. Check that you're on the internet, then try again.",
  not_set_up: "The AI isn't set up in this app yet. Fill it in yourself for now.",
  cancelled: 'Stopped.',
}

/** An AI service problem with a plain message that says what to do next. */
export class AiServiceError extends Error {
  readonly code: AiErrorCode
  constructor(code: AiErrorCode) {
    super(MESSAGES[code])
    this.name = 'AiServiceError'
    this.code = code
  }
}

export const ACCESS_CODE_KEY = 'pdf-helper.ai-code'

export function getAccessCode(): string | null {
  try { return localStorage.getItem(ACCESS_CODE_KEY) } catch { return null }
}

export function setAccessCode(code: string | null): void {
  try {
    const clean = code?.trim()
    if (clean) localStorage.setItem(ACCESS_CODE_KEY, clean)
    else localStorage.removeItem(ACCESS_CODE_KEY)
  } catch { /* storage blocked: the code lasts until the page closes */ }
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export interface CallOptions {
  fetch?: Fetch
  signal?: AbortSignal
}

const serviceUrl = (): string => (import.meta.env.VITE_AI_SERVICE_URL ?? '').replace(/\/+$/, '')

/** Stops when either signal stops. AbortSignal.any is Chrome 116+; older Chromebooks get the cancel signal alone. */
function bothSignals(signal: AbortSignal | undefined, timeout: AbortSignal): AbortSignal {
  if (!signal) return timeout
  return typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, timeout]) : signal
}

async function errorFor(r: Response): Promise<AiServiceError> {
  const body = await r.json().catch(() => null) as { error?: unknown } | null
  if (r.status === 401) return new AiServiceError('code')
  if (r.status === 413) return new AiServiceError('too_big')
  if (r.status === 429) return new AiServiceError(body?.error === 'cap' ? 'cap' : 'busy')
  if (r.status === 400) return new AiServiceError('bad_request')
  return new AiServiceError('upstream')
}

/** POST `body` to `path` with `code`. Throws AiServiceError. Returns the parsed JSON reply. */
async function post(path: string, body: unknown, code: string, timeoutMs: number, opts: CallOptions): Promise<unknown> {
  const base = serviceUrl()
  if (!base) throw new AiServiceError('not_set_up')
  const f = opts.fetch ?? ((url, init) => fetch(url, init))
  let r: Response
  try {
    r = await f(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Access-Code': code },
      body: JSON.stringify(body),
      signal: bothSignals(opts.signal, AbortSignal.timeout(timeoutMs)),
    })
  } catch {
    throw new AiServiceError(opts.signal?.aborted ? 'cancelled' : 'offline')
  }
  if (!r.ok) throw await errorFor(r)
  try { return await r.json() } catch { throw new AiServiceError('upstream') }
}

/** Like post, with the saved code. A refused code is forgotten so the app asks again. */
async function postWithSavedCode(path: string, body: unknown, timeoutMs: number, opts: CallOptions): Promise<unknown> {
  if (!serviceUrl()) throw new AiServiceError('not_set_up')
  const code = getAccessCode()
  if (!code) throw new AiServiceError('code')
  try {
    return await post(path, body, code, timeoutMs, opts)
  } catch (e) {
    if (e instanceof AiServiceError && e.code === 'code') setAccessCode(null)
    throw e
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStringList = (v: unknown) => Array.isArray(v) && v.every(s => typeof s === 'string')

function isQuestion(v: unknown): v is ServiceQuestion {
  return isObject(v) && typeof v.id === 'string' && typeof v.text === 'string'
    && isStringList(v.fields) && typeof v.help === 'string' && typeof v.researchable === 'boolean'
    && (v.search === undefined || typeof v.search === 'string')
    && (v.section === undefined || typeof v.section === 'string')
    && (v.choices === undefined || isStringList(v.choices))
}

function asFill(v: unknown): FillResponse {
  if (!isObject(v) || !isObject(v.values) || !isObject(v.sources) || !isStringList(v.unsure)
    || !Array.isArray(v.questions) || !v.questions.every(isQuestion)) throw new AiServiceError('upstream')
  return v as unknown as FillResponse
}

function asExtract(v: unknown): ExtractResponse {
  if (!isObject(v) || !Array.isArray(v.facts)) throw new AiServiceError('upstream')
  const facts = v.facts.filter((f): f is { text: string; page?: number } =>
    isObject(f) && typeof f.text === 'string' && (f.page === undefined || typeof f.page === 'number'))
  const out: ExtractResponse = { facts: facts.map(f => (f.page === undefined ? { text: f.text } : { text: f.text, page: f.page })) }
  if (Array.isArray(v.pages)) {
    out.pages = v.pages.filter((p): p is { page: number; text: string } =>
      isObject(p) && typeof p.page === 'number' && typeof p.text === 'string').map(({ page, text }) => ({ page, text }))
  }
  return out
}

function asReadPage(v: unknown): ReadPageReply {
  if (!isObject(v) || !Array.isArray(v.lines) || !Array.isArray(v.boxes)) throw new AiServiceError('upstream')
  const lines = v.lines.filter((l): l is ReadPageReply['lines'][number] => isLineRead(l) && typeof (l as { id?: unknown }).id === 'string')
  return {
    lines: lines.map(({ id, label, section, kind, whose }) => ({ id, label, section, kind, whose })),
    boxes: v.boxes.filter(isBoxRead).map(({ label, whose, x, y, w, h }) => ({ label, whose, x, y, w, h })),
  }
}

function asResearch(v: unknown): ResearchResponse {
  if (!isObject(v) || typeof v.answer !== 'string' || !Array.isArray(v.sources)) throw new AiServiceError('upstream')
  const sources = v.sources.filter((s): s is { title: string; url: string } =>
    isObject(s) && typeof s.title === 'string' && typeof s.url === 'string')
  return { answer: v.answer, sources: sources.map(({ title, url }) => ({ title, url })) }
}

/** True when the service takes `code`; false when it refuses it. Other problems throw. */
export async function checkCode(code: string, opts: CallOptions = {}): Promise<boolean> {
  try {
    await post('/v1/check', {}, code.trim(), 15_000, opts)
    return true
  } catch (e) {
    if (e instanceof AiServiceError && e.code === 'code') return false
    throw e
  }
}

export async function fillForm(req: FillRequest, opts: CallOptions = {}): Promise<FillResponse> {
  return asFill(await postWithSavedCode('/v1/fill', req, 180_000, opts))
}

export async function extractFacts(req: ExtractRequest, opts: CallOptions = {}): Promise<ExtractResponse> {
  return asExtract(await postWithSavedCode('/v1/extract', req, 180_000, opts))
}

/** What each line in a photo page is for (POST /v1/read-page). */
export async function readPage(req: ReadPageRequest, opts: CallOptions = {}): Promise<ReadPageReply> {
  return asReadPage(await postWithSavedCode('/v1/read-page', req, 120_000, opts))
}

export async function research(req: ResearchRequest, opts: CallOptions = {}): Promise<ResearchResponse> {
  return asResearch(await postWithSavedCode('/v1/research', req, 90_000, opts))
}
