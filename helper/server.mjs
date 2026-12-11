#!/usr/bin/env node
// PDF Helper's local AI helper. Listens on 127.0.0.1:4317.
//   GET  /health -> { ok: true }
//   POST /fill   { fields, details } -> { values }
// Env: PDF_HELPER_MODEL, PDF_HELPER_ORIGINS (comma list), PDF_HELPER_PORT,
//      PDF_HELPER_TIMEOUT_MS, PDF_HELPER_CODEX_HOME (codex sign-in folder), CODEX_BIN.
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { buildPrompt, parseAnswer, cleanValues, checkRequest, BadRequest, TooBig } from './fill.mjs'
import { runCodex } from './codex.mjs'

const DEV_ORIGIN = 'http://localhost:5173'
const MAX_BODY = 1_000_000
const LOCAL_HOSTS = /^(127\.0\.0\.1|localhost)(:\d+)?$/

export const DEFAULT_MODEL = 'gpt-6.2-sol'

function toOrigin(address) {
  try { return new URL(address).origin } catch { return address.replace(/\/+$/, '') }
}

export function parseOrigins(list) {
  const extra = (list ?? '').split(',').map(s => s.trim()).filter(Boolean).map(toOrigin)
  return [...new Set([DEV_ORIGIN, ...extra])]
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(body === undefined ? '' : JSON.stringify(body))
}

// Reads to the end even when the body is too big, so the page gets a 413
// answer instead of a dropped connection.
function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', c => {
      size += c.length
      if (size <= MAX_BODY) chunks.push(c)
    })
    req.on('end', () => {
      if (size > MAX_BODY) return reject(new TooBig('too big'))
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))) } catch { reject(new BadRequest('not json')) }
    })
    req.on('error', reject)
  })
}

function setCors(req, res, origins) {
  const origin = req.headers.origin
  if (!origin) return true
  if (!origins.includes(origin)) return false
  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Vary', 'Origin')
  return true
}

function preflight(res) {
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Private-Network', 'true')
  res.setHeader('Access-Control-Max-Age', '600')
  res.writeHead(204)
  res.end()
}

async function fill(req, res, runner) {
  let request
  try {
    request = checkRequest(await readJson(req))
  } catch (e) {
    return send(res, e instanceof TooBig ? 413 : 400, { error: e instanceof BadRequest ? e.message : 'bad request' })
  }
  if (request.fields.length === 0) return send(res, 200, { values: {} })
  // The page closed or cancelled: stop codex instead of letting it run on.
  const stop = new AbortController()
  res.on('close', () => { if (!res.writableFinished) stop.abort() })
  try {
    const answer = await runner(buildPrompt(request.fields, request.details), stop.signal)
    send(res, 200, { values: cleanValues(parseAnswer(answer), request.fields) })
  } catch (e) {
    console.error('fill failed:', e.message)
    if (!stop.signal.aborted) send(res, 502, { error: e.message })
  }
}

/** Build the HTTP server. `runner(prompt, signal)` returns the model's answer text. */
export function createHelper({ runner, origins }) {
  return createServer((req, res) => {
    if (!LOCAL_HOSTS.test(req.headers.host ?? '')) return send(res, 403, { error: 'bad host' })
    if (!setCors(req, res, origins)) return send(res, 403, { error: 'origin not allowed' })
    const path = new URL(req.url ?? '/', 'http://localhost').pathname
    if (req.method === 'OPTIONS') return preflight(res)
    if (req.method === 'GET' && path === '/health') return send(res, 200, { ok: true })
    if (req.method === 'POST' && path === '/fill') return void fill(req, res, runner)
    send(res, 404, { error: 'not found' })
  })
}

function main() {
  const env = process.env
  const model = env.PDF_HELPER_MODEL || DEFAULT_MODEL
  const timeoutMs = Number(env.PDF_HELPER_TIMEOUT_MS) || 120_000
  const port = Number(env.PDF_HELPER_PORT) || 4317
  const origins = parseOrigins(env.PDF_HELPER_ORIGINS)
  const codexHome = env.PDF_HELPER_CODEX_HOME || env.CODEX_HOME
  const runner = (prompt, signal) =>
    runCodex(prompt, { bin: env.CODEX_BIN || 'codex', model, timeoutMs, signal, codexHome })
  createHelper({ runner, origins }).listen(port, '127.0.0.1', () => {
    console.log(`PDF Helper AI is ready on http://127.0.0.1:${port} (model ${model})`)
    console.log(`Allowed pages: ${origins.join(', ')}`)
  })
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
