import { handle } from '../src/router'
import type { Deps, Env } from '../src/env'
import { Guard, type GuardStore } from '../src/guard'

/** Durable Object storage that lives in memory. */
export class MemoryStore implements GuardStore {
  map = new Map<string, unknown>()
  async get<T>(key: string) { return this.map.get(key) as T | undefined }
  async put<T>(key: string, value: T) { this.map.set(key, value) }
  async delete(keys: string[]) { return keys.filter(k => this.map.delete(k)).length }
  async list<T>({ prefix }: { prefix: string }) {
    return new Map([...this.map].filter(([k]) => k.startsWith(prefix))) as Map<string, T>
  }
}

/** One Guard in memory, reached the way the Worker reaches the Durable Object. */
function fakeGuardNamespace(store: MemoryStore) {
  const guard = new Guard(store)
  return { idFromName: () => 'global', get: () => guard } as unknown as Env['GUARD']
}

export const CODE = 'test-code-123'

export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export async function makeEnv(over: Partial<Env> = {}): Promise<Env & { store: MemoryStore }> {
  const store = new MemoryStore()
  return {
    ANTHROPIC_API_KEY: 'sk-test',
    PERPLEXITY_API_KEY: 'pplx-test',
    ACCESS_CODE_HASH: await sha256Hex(CODE),
    DAILY_CAP_USD: '2',
    ALLOWED_ORIGINS: 'https://sambrody62.github.io,http://localhost:5173',
    GUARD: fakeGuardNamespace(store),
    store,
    ...over,
  } as Env & { store: MemoryStore }
}

export interface Call { url: string; body: Record<string, unknown>; headers: Headers }

/** A fetch that records calls and answers with the given replies in order. */
export function fakeFetch(...replies: unknown[]) {
  const calls: Call[] = []
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    calls.push({ url, body: JSON.parse(String(init?.body ?? '{}')), headers: new Headers(init?.headers) })
    const reply = replies[Math.min(calls.length - 1, replies.length - 1)]
    if (reply instanceof Response) return reply
    return new Response(JSON.stringify(reply), { status: 200, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  return { fn, calls }
}

/** A Claude reply whose text is the given JSON answer. */
export function claudeReply(answer: unknown, over: Record<string, unknown> = {}) {
  return {
    id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-sonnet-5-5',
    content: [{ type: 'text', text: JSON.stringify(answer) }],
    stop_reason: 'end_turn', stop_details: null, stop_sequence: null,
    usage: { input_tokens: 1000, output_tokens: 500, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
    ...over,
  }
}

export interface Opts { code?: string | null; origin?: string | null; ip?: string; method?: string; raw?: string }

export function request(path: string, body: unknown, o: Opts = {}): Request {
  const headers = new Headers({ 'content-type': 'application/json', 'cf-connecting-ip': o.ip ?? '1.2.3.4' })
  if (o.code !== null) headers.set('x-access-code', o.code ?? CODE)
  if (o.origin !== null) headers.set('origin', o.origin ?? 'https://sambrody62.github.io')
  const method = o.method ?? 'POST'
  return new Request(`https://ai.example${path}`, { method, headers, body: method === 'POST' ? (o.raw ?? JSON.stringify(body)) : undefined })
}

export async function call(env: Env, req: Request, fetchFn: typeof fetch = fakeFetch().fn, now = Date.UTC(2026, 11, 11, 12)) {
  const deps: Deps = { fetch: fetchFn, now: () => now }
  const res = await handle(req, env, deps)
  const text = await res.text()
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null }
}
