import { ServiceError, type Deps, type Env } from './env'
import { extract } from './extract'
import { fill } from './fill'
import { admit, allowedOrigins, corsHeaders } from './gate'
import { readPage } from './readPage'
import { research } from './research'

type Handler = (body: unknown, env: Env, deps: Deps) => Promise<unknown>

/** Each route with its largest allowed body in bytes. */
const ROUTES: Record<string, { run: Handler; maxBytes: number }> = {
  '/v1/check': { run: async () => ({ ok: true }), maxBytes: 4_000 },
  '/v1/fill': { run: fill, maxBytes: 3_000_000 },
  // 8 images x 1.5 MB as base64 (x4/3) plus up to 200k characters of text.
  '/v1/extract': { run: extract, maxBytes: 17_000_000 },
  '/v1/research': { run: research, maxBytes: 8_000 },
  // One 1.5 MB page picture as base64 (x4/3) plus up to 300 lines.
  '/v1/read-page': { run: readPage, maxBytes: 2_100_000 },
}

function json(status: number, body: unknown, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

async function readBody(req: Request, maxBytes: number): Promise<unknown> {
  if (Number(req.headers.get('Content-Length') ?? 0) > maxBytes) throw new ServiceError('too_big')
  const text = await req.text()
  if (text.length > maxBytes) throw new ServiceError('too_big')
  try {
    return JSON.parse(text)
  } catch {
    throw new ServiceError('bad_request')
  }
}

function errorReply(e: unknown, path: string, cors: Record<string, string>): Response {
  // Only the route and the short code are logged: never bodies, codes or keys.
  if (!(e instanceof ServiceError)) {
    console.error(JSON.stringify({ path, error: 'internal', type: e instanceof Error ? e.name : typeof e }))
    return json(502, { error: 'upstream', reason: 'internal' }, cors)
  }
  if (e.code === 'upstream') console.error(JSON.stringify({ path, error: e.code, reason: e.reason }))
  return json(e.status, e.reason && e.code === 'upstream' ? { error: e.code, reason: e.reason } : { error: e.code }, cors)
}

export async function handle(req: Request, env: Env, deps: Deps): Promise<Response> {
  const path = new URL(req.url).pathname
  const origin = req.headers.get('Origin')
  if (origin && !allowedOrigins(env).includes(origin)) return json(403, { error: 'origin' }, {})
  const cors = corsHeaders(origin)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  try {
    const route = ROUTES[path]
    if (!route) throw new ServiceError('not_found')
    if (req.method !== 'POST') throw new ServiceError('method')
    await admit(req, env, deps)
    const body = await readBody(req, route.maxBytes)
    return json(200, await route.run(body, env, deps), cors)
  } catch (e) {
    return errorReply(e, path, cors)
  }
}
