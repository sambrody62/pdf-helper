import { ServiceError, type Deps, type Env } from './env'

/** Claude Sonnet 5.5, dollars per 1M tokens. */
export const SONNET = { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.1 }

/**
 * Perplexity, checked 2026-12-11 on docs.perplexity.ai: perplexity/sonar on the Agent API is
 * $0.25 in / $2.50 out per 1M tokens, plus $0.0025 per web_search call. We use the reply's
 * usage.cost.total_cost when it is there and these numbers only as a fallback.
 */
export const SONAR = { input: 0.25, output: 2.5, perSearch: 0.0025 }

const DAY_TTL = 3 * 24 * 3600

const dayKey = (deps: Deps) => `spend:${new Date(deps.now()).toISOString().slice(0, 10)}`
const capOf = (env: Env) => {
  const n = Number(env.DAILY_CAP_USD)
  return Number.isFinite(n) && n > 0 ? n : 2
}

async function spentToday(env: Env, deps: Deps): Promise<number> {
  return Number((await env.SPEND.get(dayKey(deps))) ?? 0) || 0
}

/** Refuse with `cap` when today's spend plus the worst-case cost of this call would pass the cap. */
export async function checkCap(env: Env, deps: Deps, worstCase: number): Promise<void> {
  if ((await spentToday(env, deps)) + worstCase > capOf(env)) throw new ServiceError('cap')
}

/** Add what a call really cost. KV is eventually consistent: a near-simultaneous burst can pass the cap by a few calls. */
export async function addSpend(env: Env, deps: Deps, dollars: number): Promise<void> {
  if (!(dollars > 0)) return
  const total = (await spentToday(env, deps)) + dollars
  await env.SPEND.put(dayKey(deps), total.toFixed(6), { expirationTtl: DAY_TTL })
}

export interface ClaudeUsage {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens?: number | null
  cache_read_input_tokens?: number | null
}

export function sonnetCost(u: ClaudeUsage): number {
  const m = 1_000_000
  return (u.input_tokens * SONNET.input + u.output_tokens * SONNET.output
    + (u.cache_creation_input_tokens ?? 0) * SONNET.cacheWrite + (u.cache_read_input_tokens ?? 0) * SONNET.cacheRead) / m
}

/** Rough upper bound before a call: ~3 characters per token, every output token used, ~1,600 tokens per page image. */
export function sonnetWorstCase(inputChars: number, maxTokens: number, images = 0): number {
  const inTokens = inputChars / 3 + images * 1600
  return (inTokens * SONNET.cacheWrite + maxTokens * SONNET.output) / 1_000_000
}
