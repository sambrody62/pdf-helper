import type { GuardObject } from './guardObject'

export interface Env {
  ANTHROPIC_API_KEY: string
  PERPLEXITY_API_KEY?: string
  /** Lower-case hex SHA-256 of the access code. */
  ACCESS_CODE_HASH: string
  /** Dollars per UTC day; default 2. */
  DAILY_CAP_USD?: string
  /** Comma-separated origins allowed to call us. */
  ALLOWED_ORIGINS?: string
  /** Spend, request and wrong-code counters (one Durable Object). */
  GUARD: DurableObjectNamespace<GuardObject>
}

/** Things tests swap out. */
export interface Deps {
  fetch: typeof fetch
  now: () => number
}

/** Short error codes from the API contract. */
export type ErrorCode = 'code' | 'cap' | 'busy' | 'too_big' | 'bad_request' | 'upstream' | 'origin' | 'not_found' | 'method'

const STATUS: Record<ErrorCode, number> = {
  code: 401, cap: 429, busy: 429, too_big: 413, bad_request: 400, upstream: 502, origin: 403, not_found: 404, method: 405,
}

/** Thrown anywhere in a handler; the router turns it into a JSON error reply. */
export class ServiceError extends Error {
  readonly status: number
  readonly code: ErrorCode
  readonly reason?: string
  constructor(code: ErrorCode, reason?: string) {
    super(reason ? `${code}: ${reason}` : code)
    this.code = code
    this.status = STATUS[code]
    this.reason = reason
  }
}
