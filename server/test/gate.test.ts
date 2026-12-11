import { describe, it, expect } from 'vitest'
import { call, makeEnv, request } from './helpers'

describe('access code', () => {
  it('says ok for a good code', async () => {
    const r = await call(await makeEnv(), request('/v1/check', {}))
    expect(r.status).toBe(200)
    expect(r.body).toEqual({ ok: true })
  })

  it('refuses a missing or wrong code with 401 code', async () => {
    const env = await makeEnv()
    expect((await call(env, request('/v1/check', {}, { code: null }))).body).toEqual({ error: 'code' })
    const wrong = await call(env, request('/v1/check', {}, { code: 'nope' }))
    expect(wrong.status).toBe(401)
    expect(wrong.body).toEqual({ error: 'code' })
  })

  it('refuses every code when no hash is set', async () => {
    const r = await call(await makeEnv({ ACCESS_CODE_HASH: '' }), request('/v1/check', {}))
    expect(r.status).toBe(401)
  })
})

describe('CORS', () => {
  it('answers a preflight from an allowed origin', async () => {
    const r = await call(await makeEnv(), request('/v1/fill', null, { method: 'OPTIONS', origin: 'http://localhost:5173' }))
    expect(r.status).toBe(204)
    expect(r.headers.get('access-control-allow-origin')).toBe('http://localhost:5173')
    expect(r.headers.get('access-control-allow-headers')).toMatch(/x-access-code/i)
  })

  it('puts the origin on normal replies, including errors', async () => {
    const r = await call(await makeEnv(), request('/v1/check', {}, { code: 'bad' }))
    expect(r.headers.get('access-control-allow-origin')).toBe('https://sambrody62.github.io')
  })

  it('refuses other origins', async () => {
    const r = await call(await makeEnv(), request('/v1/check', {}, { origin: 'https://evil.example' }))
    expect(r.status).toBe(403)
    expect(r.headers.get('access-control-allow-origin')).toBeNull()
  })
})

describe('requests', () => {
  it('404s an unknown path and 405s a GET', async () => {
    const env = await makeEnv()
    expect((await call(env, request('/v1/nope', {}))).status).toBe(404)
    expect((await call(env, request('/v1/check', null, { method: 'GET' }))).status).toBe(405)
  })

  it('400s a body that is not JSON', async () => {
    const r = await call(await makeEnv(), request('/v1/fill', null, { raw: '{oops' }))
    expect(r.status).toBe(400)
    expect(r.body).toEqual({ error: 'bad_request' })
  })

  it('413s a body over the route limit', async () => {
    const r = await call(await makeEnv(), request('/v1/research', { question: 'x'.repeat(20000) }))
    expect(r.status).toBe(413)
    expect(r.body).toEqual({ error: 'too_big' })
  })
})

describe('rate limit', () => {
  it('allows 30 requests per IP in 10 minutes, then says busy', async () => {
    const env = await makeEnv()
    for (let i = 0; i < 30; i++) expect((await call(env, request('/v1/check', {}))).status).toBe(200)
    const r = await call(env, request('/v1/check', {}))
    expect(r.status).toBe(429)
    expect(r.body).toEqual({ error: 'busy' })
    expect((await call(env, request('/v1/check', {}, { ip: '9.9.9.9' }))).status).toBe(200)
  })

  it('starts again in the next window', async () => {
    const env = await makeEnv()
    const t = Date.UTC(2026, 11, 11, 12)
    for (let i = 0; i < 30; i++) await call(env, request('/v1/check', {}), undefined, t)
    expect((await call(env, request('/v1/check', {}), undefined, t + 11 * 60_000)).status).toBe(200)
  })

  it('counts wrong codes too, so codes cannot be guessed fast', async () => {
    const env = await makeEnv()
    for (let i = 0; i < 30; i++) await call(env, request('/v1/check', {}, { code: `guess${i}` }))
    expect((await call(env, request('/v1/check', {}))).status).toBe(429)
  })
})

describe('wrong-code lockout', () => {
  it('after 10 wrong codes from one address, even the right code waits an hour', async () => {
    const env = await makeEnv()
    const t = Date.UTC(2026, 11, 11, 12)
    for (let i = 0; i < 10; i++) expect((await call(env, request('/v1/check', {}, { code: `g${i}` }), undefined, t)).status).toBe(401)
    expect((await call(env, request('/v1/check', {}), undefined, t + 11 * 60_000)).body).toEqual({ error: 'busy' })
    expect((await call(env, request('/v1/check', {}, { ip: '9.9.9.9' }), undefined, t)).status).toBe(200)
    expect((await call(env, request('/v1/check', {}), undefined, t + 61 * 60_000)).status).toBe(200)
  })

  it('treats a whole IPv6 /64 as one address', async () => {
    const env = await makeEnv()
    for (let i = 0; i < 10; i++) await call(env, request('/v1/check', {}, { code: 'x', ip: `2001:db8:1:2::${i + 1}` }))
    expect((await call(env, request('/v1/check', {}, { ip: '2001:db8:1:2::ff' }))).status).toBe(429)
  })
})
