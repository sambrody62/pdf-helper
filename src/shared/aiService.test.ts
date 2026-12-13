import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ACCESS_CODE_KEY, AiServiceError, checkCode, extractFacts, fillForm, getAccessCode, research, setAccessCode,
} from './aiService'

const BASE = 'https://ai.example.com'

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function fakeFetch(...replies: (Response | Error | DOMException)[]) {
  return vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => {
    const next = replies.shift()
    if (!next) throw new Error('no more replies')
    if (!(next instanceof Response)) throw next
    return next
  })
}

const sent = (f: ReturnType<typeof fakeFetch>, call = 0) => {
  const [url, init] = f.mock.calls[call]
  return { url, init: init!, body: JSON.parse(String(init!.body)), headers: init!.headers as Record<string, string> }
}

async function errorOf(p: Promise<unknown>): Promise<AiServiceError> {
  try { await p } catch (e) { return e as AiServiceError }
  throw new Error('expected an error')
}

beforeEach(() => {
  vi.stubEnv('VITE_AI_SERVICE_URL', BASE)
  localStorage.clear()
  setAccessCode('secret-1')
})
afterEach(() => vi.unstubAllEnvs())

describe('access code', () => {
  it('is kept in localStorage under pdf-helper.ai-code', () => {
    setAccessCode('  abc  ')
    expect(localStorage.getItem(ACCESS_CODE_KEY)).toBe('abc')
    expect(getAccessCode()).toBe('abc')
  })
})

describe('fillForm', () => {
  const req = {
    fields: [{ name: 'name', type: 'text' as const, label: 'Name', page: 1 }],
    details: { firstName: 'Ann', ssn: '[SSN]' },
    facts: [{ id: 'f1', text: 'Case number: 12', source: 'Order' }],
    answers: [{ question: 'Which county?', answer: 'Cook' }],
  }
  const reply = {
    values: { name: 'Ann' }, sources: { name: 'details' }, unsure: [],
    questions: [{ id: 'q1', text: 'Which court?', fields: ['court'], help: 'On your papers', researchable: true }],
  }

  it('posts the request with the access code and returns the answer', async () => {
    const f = fakeFetch(json(200, reply))
    expect(await fillForm(req, { fetch: f })).toEqual(reply)
    const { url, init, body, headers } = sent(f)
    expect(url).toBe(`${BASE}/v1/fill`)
    expect(init.method).toBe('POST')
    expect(headers['X-Access-Code']).toBe('secret-1')
    expect(headers['Content-Type']).toBe('application/json')
    expect(body).toEqual(req)
  })

  it('drops a trailing slash from the service address', async () => {
    vi.stubEnv('VITE_AI_SERVICE_URL', `${BASE}/`)
    const f = fakeFetch(json(200, reply))
    await fillForm(req, { fetch: f })
    expect(sent(f).url).toBe(`${BASE}/v1/fill`)
  })

  it('treats an answer of the wrong shape as a failure', async () => {
    const e = await errorOf(fillForm(req, { fetch: fakeFetch(json(200, { values: 'nope' })) }))
    expect(e.code).toBe('upstream')
  })

  it('sends the form\'s instructions and short passages from her papers, and keeps a question\'s section', async () => {
    const withSection = { ...reply, questions: [{ ...reply.questions[0], section: 'Part 2. Children' }] }
    const f = fakeFetch(json(200, withSection))
    const more = {
      ...req,
      instructions: [{ title: 'Form instructions', text: 'Leave section 4 blank.', page: 2 }],
      excerpts: [{ id: 'x1', text: 'Case No. 22-FA-1', source: 'Court order', page: 3 }],
    }
    expect(await fillForm(more, { fetch: f })).toEqual(withSection)
    expect(sent(f).body).toEqual(more)
  })

  it('keeps the choices of a choice question, and treats choices that are not words as a failure', async () => {
    const withChoices = { ...reply, questions: [{ ...reply.questions[0], choices: ['Petitioner', 'Respondent'] }] }
    expect(await fillForm(req, { fetch: fakeFetch(json(200, withChoices)) })).toEqual(withChoices)
    const bad = { ...reply, questions: [{ ...reply.questions[0], choices: [1, 2] }] }
    expect((await errorOf(fillForm(req, { fetch: fakeFetch(json(200, bad)) }))).code).toBe('upstream')
  })

  it('treats a question whose section is not words as a failure', async () => {
    const bad = { ...reply, questions: [{ ...reply.questions[0], section: 4 }] }
    expect((await errorOf(fillForm(req, { fetch: fakeFetch(json(200, bad)) }))).code).toBe('upstream')
  })
})

describe('errors', () => {
  const run = (r: Response | Error) => errorOf(extractFacts({ title: 'Lease', text: 'hi' }, { fetch: fakeFetch(r) }))

  it('asks for the access code on 401 and forgets the stored one', async () => {
    const e = await run(json(401, { error: 'code' }))
    expect(e).toBeInstanceOf(AiServiceError)
    expect(e.code).toBe('code')
    expect(e.message).toMatch(/access code/i)
    expect(getAccessCode()).toBeNull()
  })

  it('says the daily limit is used up on 429 cap', async () => {
    const e = await run(json(429, { error: 'cap' }))
    expect(e.code).toBe('cap')
    expect(e.message).toBe('The AI has done enough for today. Try again tomorrow, or fill it in yourself.')
  })

  it('says to wait on 429 busy', async () => {
    const e = await run(json(429, { error: 'busy' }))
    expect(e.code).toBe('busy')
    expect(e.message).toMatch(/wait a minute/i)
  })

  it('says it is too big on 413', async () => {
    expect((await run(json(413, { error: 'too_big' }))).code).toBe('too_big')
  })

  it('maps 502 and odd replies to upstream', async () => {
    expect((await run(json(502, { error: 'upstream' }))).code).toBe('upstream')
    expect((await run(new Response('oops', { status: 500 }))).code).toBe('upstream')
  })

  it('says to get online when the request cannot be sent', async () => {
    const e = await run(new TypeError('Failed to fetch'))
    expect(e.code).toBe('offline')
    expect(e.message).toMatch(/internet/i)
  })

  it('asks for the code without calling the service when none is saved', async () => {
    localStorage.clear()
    const f = fakeFetch()
    const e = await errorOf(research({ question: 'q' }, { fetch: f }))
    expect(e.code).toBe('code')
    expect(f).not.toHaveBeenCalled()
  })

  it('says the AI is not set up when there is no service address', async () => {
    vi.stubEnv('VITE_AI_SERVICE_URL', '')
    const f = fakeFetch()
    const e = await errorOf(research({ question: 'q' }, { fetch: f }))
    expect(e.code).toBe('not_set_up')
    expect(f).not.toHaveBeenCalled()
  })

  it('stops quietly when cancelled', async () => {
    const stop = new AbortController()
    stop.abort()
    const f = fakeFetch(new DOMException('aborted', 'AbortError'))
    const e = await errorOf(research({ question: 'q' }, { fetch: f, signal: stop.signal }))
    expect(e.code).toBe('cancelled')
  })
})

describe('extractFacts', () => {
  it('sends pictures and returns facts', async () => {
    const f = fakeFetch(json(200, { facts: [{ text: 'Case number: 1', page: 2 }] }))
    const out = await extractFacts({ title: 'Order', images: ['AAA'] }, { fetch: f })
    expect(out.facts).toEqual([{ text: 'Case number: 1', page: 2 }])
    expect(sent(f).url).toBe(`${BASE}/v1/extract`)
    expect(sent(f).body).toEqual({ title: 'Order', images: ['AAA'] })
  })

  it('returns the words of each picture page when the service sends them, dropping bad ones', async () => {
    const pages = [{ page: 1, text: 'Case number: 1' }, { page: 'x', text: 'bad' }, { page: 2 }]
    const f = fakeFetch(json(200, { facts: [], pages }))
    const out = await extractFacts({ title: 'Order', images: ['AAA'] }, { fetch: f })
    expect(out).toEqual({ facts: [], pages: [{ page: 1, text: 'Case number: 1' }] })
  })

  it('leaves pages out when the service sends none', async () => {
    const f = fakeFetch(json(200, { facts: [] }))
    expect(await extractFacts({ title: 'Order', text: 'hi' }, { fetch: f })).toEqual({ facts: [] })
  })
})

describe('research', () => {
  it('returns the answer and its sources', async () => {
    const reply = { answer: 'Cook County', sources: [{ title: 'Court', url: 'https://court.example' }] }
    const f = fakeFetch(json(200, reply))
    expect(await research({ question: 'Which county is Chicago in?' }, { fetch: f })).toEqual(reply)
    expect(sent(f).url).toBe(`${BASE}/v1/research`)
  })
})

describe('checkCode', () => {
  it('is true when the service takes the code, and sends that code', async () => {
    const f = fakeFetch(json(200, { ok: true }))
    expect(await checkCode('new-code', { fetch: f })).toBe(true)
    expect(sent(f).headers['X-Access-Code']).toBe('new-code')
  })

  it('is false on 401 and keeps the saved code', async () => {
    expect(await checkCode('bad', { fetch: fakeFetch(json(401, { error: 'code' })) })).toBe(false)
    expect(getAccessCode()).toBe('secret-1')
  })

  it('throws other problems so the person knows what to do', async () => {
    expect((await errorOf(checkCode('x', { fetch: fakeFetch(new TypeError('x')) }))).code).toBe('offline')
  })
})
