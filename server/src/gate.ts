import { ServiceError, type Deps, type Env } from './env'
import { guardOf, ipKey } from './guard'

const DEFAULT_ORIGINS = 'https://sambrody62.github.io,http://localhost:5173'

export function allowedOrigins(env: Env): string[] {
  return (env.ALLOWED_ORIGINS || DEFAULT_ORIGINS).split(',').map(s => s.trim()).filter(Boolean)
}

/** CORS headers for an allowed origin; none for a request without an Origin (curl, tests). */
export function corsHeaders(origin: string | null): Record<string, string> {
  if (!origin) return {}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Access-Code',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}

/** Same time whatever the strings hold, so the hash can't be guessed a letter at a time. */
function sameText(a: string, b: string): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0)
  return diff === 0
}

export async function checkCode(req: Request, env: Env): Promise<void> {
  const code = req.headers.get('X-Access-Code')
  const want = (env.ACCESS_CODE_HASH || '').trim().toLowerCase()
  if (!code || !want) throw new ServiceError('code')
  if (!sameText(await sha256Hex(code), want)) throw new ServiceError('code')
}

/**
 * The access code check, behind the per-address limits: too many requests, or too many
 * wrong codes, and the address waits (busy) before its code is even looked at.
 */
export async function admit(req: Request, env: Env, deps: Deps): Promise<void> {
  const ip = ipKey(req)
  const guard = guardOf(env)
  if (!(await guard.admit(ip, deps.now()))) throw new ServiceError('busy')
  try {
    await checkCode(req, env)
  } catch (e) {
    await guard.failed(ip, deps.now())
    throw e
  }
}
