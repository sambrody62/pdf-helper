import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createHelper, parseOrigins } from '../server.mjs'

const APP = 'http://localhost:5173'
let server
let base
let lastPrompt = ''
let reply = '{"values":{"Name":"Jane","Hacker":"x","Agree":true}}'
let lastSignal = null

before(async () => {
  const runner = async (prompt, signal) => {
    lastPrompt = prompt
    lastSignal = signal
    if (reply === 'HANG') return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('cancelled'))))
    if (reply === 'THROW') throw new Error('codex took too long')
    return reply
  }
  server = createHelper({ runner, origins: [APP] })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}`
})
after(() => server.close())

const fields = [{ name: 'Name', type: 'text', page: 1 }, { name: 'Agree', type: 'checkbox', page: 1 }]
const post = (body, origin = APP, signal) => fetch(`${base}/fill`, {
  method: 'POST',
  signal,
  headers: { 'Content-Type': 'application/json', Origin: origin },
  body: typeof body === 'string' ? body : JSON.stringify(body),
})

test('health answers ok with CORS for the app', async () => {
  const r = await fetch(`${base}/health`, { headers: { Origin: APP } })
  assert.equal(r.status, 200)
  assert.equal(r.headers.get('access-control-allow-origin'), APP)
  assert.deepEqual(await r.json(), { ok: true })
})

test('preflight allows private network access for the app', async () => {
  const r = await fetch(`${base}/fill`, {
    method: 'OPTIONS',
    headers: {
      Origin: APP,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Private-Network': 'true',
    },
  })
  assert.equal(r.status, 204)
  assert.equal(r.headers.get('access-control-allow-private-network'), 'true')
  assert.equal(r.headers.get('access-control-allow-origin'), APP)
  assert.match(r.headers.get('access-control-allow-headers'), /content-type/i)
})

test('other web sites are refused', async () => {
  const r = await post({ fields, details: {} }, 'https://evil.example')
  assert.equal(r.status, 403)
  assert.equal(r.headers.get('access-control-allow-origin'), null)
  const pre = await fetch(`${base}/fill`, { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } })
  assert.equal(pre.status, 403)
})

test('fill returns only known, valid values', async () => {
  const r = await post({ fields, details: { name: 'Jane' } })
  assert.equal(r.status, 200)
  assert.deepEqual(await r.json(), { values: { Name: 'Jane', Agree: true } })
  assert.ok(lastPrompt.includes('"Name"'))
})

test('fill with no boxes answers empty without calling codex', async () => {
  lastPrompt = ''
  const r = await post({ fields: [], details: {} })
  assert.deepEqual(await r.json(), { values: {} })
  assert.equal(lastPrompt, '')
})

test('a bad body gets 400', async () => {
  assert.equal((await post('not json')).status, 400)
  assert.equal((await post({ fields: 'x', details: {} })).status, 400)
})

test('a codex failure gets 502 with a message', async () => {
  reply = 'THROW'
  const r = await post({ fields, details: {} })
  assert.equal(r.status, 502)
  assert.match((await r.json()).error, /too long/)
  reply = 'nonsense'
  assert.equal((await post({ fields, details: {} })).status, 502)
})

test('unknown paths get 404', async () => {
  assert.equal((await fetch(`${base}/nope`, { headers: { Origin: APP } })).status, 404)
})

test('parseOrigins keeps only the site part of a full web address', () => {
  assert.deepEqual(
    parseOrigins('https://me.github.io/pdf-helper/, https://b.example/app/index.html'),
    ['http://localhost:5173', 'https://me.github.io', 'https://b.example'],
  )
})

test('parseOrigins always includes localhost:5173 and splits a list', () => {
  assert.deepEqual(parseOrigins(undefined), ['http://localhost:5173'])
  assert.deepEqual(
    parseOrigins('https://a.example, https://b.example/'),
    ['http://localhost:5173', 'https://a.example', 'https://b.example'],
  )
})

test('closing the request stops the codex run', async () => {
  reply = 'HANG'
  lastSignal = null
  const stop = new AbortController()
  const r = post({ fields, details: {} }, APP, stop.signal).catch(() => 'closed')
  for (let i = 0; !lastSignal && i < 100; i++) await new Promise(res => setTimeout(res, 10))
  assert.ok(lastSignal, 'runner gets a signal')
  assert.equal(lastSignal.aborted, false)
  stop.abort()
  assert.equal(await r, 'closed')
  await new Promise(res => setTimeout(res, 50))
  assert.equal(lastSignal.aborted, true)
  reply = '{"values":{}}'
})

test('a finished request does not count as closed early', async () => {
  reply = '{"values":{"Name":"L"}}'
  await (await post({ fields, details: {} })).json()
  await new Promise(res => setTimeout(res, 50))
  assert.equal(lastSignal.aborted, false)
})

test('too many boxes gets 413, not a dropped connection', async () => {
  const many = Array.from({ length: 501 }, (_, i) => ({ name: `f${i}`, type: 'text' }))
  const r = await post({ fields: many, details: {} })
  assert.equal(r.status, 413)
  assert.equal(r.headers.get('access-control-allow-origin'), APP)
})

test('a body over 1 MB gets 413, not a dropped connection', async () => {
  const r = await post({ fields, details: { other: 'x'.repeat(1_100_000) } })
  assert.equal(r.status, 413)
})

test('a long dropdown keeps every choice', async () => {
  const options = Array.from({ length: 250 }, (_, i) => `Country ${i}`)
  reply = '{"values":{"Country":"Country 230"}}'
  const r = await post({ fields: [{ name: 'Country', type: 'choice', options }], details: {} })
  assert.deepEqual(await r.json(), { values: { Country: 'Country 230' } })
})
