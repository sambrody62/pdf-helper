/**
 * STUB FOR INTEGRATION. A minimal client for the hosted AI service, written so
 * "Fill with AI" can be built on its own branch. The docs agent's real
 * src/shared/aiService.ts replaces this file; keep the exported names the same.
 */

export type AiErrorCode = 'code' | 'cap' | 'busy' | 'too_big' | 'bad_request' | 'upstream' | 'offline'

export class AiServiceError extends Error {
  readonly code: AiErrorCode
  constructor(code: AiErrorCode) {
    super(code)
    this.code = code
  }
}

/** A form box as the service sees it. */
export interface ServiceField {
  name: string
  type: string
  label?: string
  section?: string
  row?: string
  options?: { value: string; label: string }[]
  page: number
  readOnly?: boolean
}

export interface ServiceFact { id: string; text: string; source: string }
export interface ServiceAnswer { question: string; answer: string }
export interface ServiceQuestion { id: string; text: string; fields: string[]; help: string; researchable: boolean }

export interface FillBody { fields: ServiceField[]; details: Record<string, string>; facts: ServiceFact[]; answers: ServiceAnswer[] }
export interface FillReply {
  values: Record<string, string | boolean>
  sources: Record<string, string>
  unsure: string[]
  questions: ServiceQuestion[]
}
export interface ResearchReply { answer: string; sources: { title: string; url: string }[] }
export interface ExtractReply { facts: { text: string; page?: number }[] }

const KEY = 'pdf-helper.access-code'
const BASE = (import.meta.env.VITE_AI_SERVICE_URL ?? '') as string

export function getAccessCode(): string {
  try { return localStorage.getItem(KEY) ?? '' } catch { return '' }
}

export function setAccessCode(code: string): void {
  try { localStorage.setItem(KEY, code) } catch { /* private window: the code lasts until the page closes */ }
}

const CODES: AiErrorCode[] = ['code', 'cap', 'busy', 'too_big', 'bad_request', 'upstream']

async function post<T>(path: string, body: unknown, code: string, signal?: AbortSignal): Promise<T> {
  if (!code) throw new AiServiceError('code')
  let r: Response
  try {
    r = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Access-Code': code },
      body: JSON.stringify(body),
      signal,
    })
  } catch {
    throw new AiServiceError('offline')
  }
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new AiServiceError(CODES.includes(data?.error) ? data.error : 'upstream')
  return data as T
}

export const fill = (body: FillBody, signal?: AbortSignal) => post<FillReply>('/v1/fill', body, getAccessCode(), signal)
export const extract = (body: { title: string; text?: string; images?: string[] }, signal?: AbortSignal) =>
  post<ExtractReply>('/v1/extract', body, getAccessCode(), signal)
export const research = (body: { question: string; context?: string }, signal?: AbortSignal) =>
  post<ResearchReply>('/v1/research', body, getAccessCode(), signal)

/** True when the service takes this code. Does not save it. */
export async function check(code: string): Promise<boolean> {
  try {
    await post('/v1/check', {}, code)
    return true
  } catch {
    return false
  }
}
