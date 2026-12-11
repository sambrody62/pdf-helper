import { describe, it, expect } from 'vitest'
import { call, fakeFetch, makeEnv, request } from './helpers'

const reply = {
  id: 'r1', object: 'response', status: 'completed', model: 'perplexity/sonar',
  output: [
    { type: 'search_results', queries: ['mercer county court address'], results: [
      { id: 1, title: 'Mercer County Courthouse', url: 'https://example.gov/court', snippet: '...' },
      { id: 2, title: 'Dup', url: 'https://example.gov/court', snippet: '...' },
      { id: 3, title: '', url: 'https://example.org/info', snippet: '...' },
    ] },
    { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'The court is at 175 S Broad St.' }] },
  ],
  usage: { input_tokens: 200, output_tokens: 100, total_tokens: 300, cost: { currency: 'USD', input_cost: 0.00005, output_cost: 0.00025, total_cost: 0.0028 } },
}

describe('/v1/research', () => {
  it('asks Perplexity Sonar with web search and returns the answer with sources', async () => {
    const f = fakeFetch(reply)
    const env = await makeEnv()
    const r = await call(env, request('/v1/research', { question: 'What is the address of the Mercer County family court?' }), f.fn)
    expect(r.status).toBe(200)
    expect(r.body).toEqual({
      answer: 'The court is at 175 S Broad St.',
      sources: [{ title: 'Mercer County Courthouse', url: 'https://example.gov/court' }, { title: 'example.org', url: 'https://example.org/info' }],
    })
    const sent = f.calls[0]
    expect(sent.url).toBe('https://api.perplexity.ai/v1/agent')
    expect(sent.headers.get('authorization')).toBe('Bearer pplx-test')
    expect(sent.body.model).toBe('perplexity/sonar')
    expect(sent.body.tools).toEqual([{ type: 'web_search' }])
    expect(sent.body.input).toContain('Mercer County family court')
    expect(Number(env.SPEND.store.get('spend:2026-12-11'))).toBeCloseTo(0.0028, 6)
  })

  it('sends plain text: no bold marks or [1] citation numbers', async () => {
    const marked = { ...reply, output: [reply.output[0], { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Miami is in **Ottawa County**[1][2]. It is the __county seat__ [3].' }] }] }
    const r = await call(await makeEnv(), request('/v1/research', { question: 'What county is Miami, OK in?' }), fakeFetch(marked).fn)
    expect((r.body as { answer: string }).answer).toBe('Miami is in Ottawa County. It is the county seat.')
  })

  it('estimates the cost when Perplexity sends none', async () => {
    const env = await makeEnv()
    const noCost = { ...reply, usage: { input_tokens: 1_000_000, output_tokens: 0, total_tokens: 1 } }
    await call(env, request('/v1/research', { question: 'q?' }), fakeFetch(noCost).fn)
    // $0.25 per 1M input + one web search at $0.0025
    expect(Number(env.SPEND.store.get('spend:2026-12-11'))).toBeCloseTo(0.2525, 6)
  })

  it('passes short context along', async () => {
    const f = fakeFetch(reply)
    await call(await makeEnv(), request('/v1/research', { question: 'Which county is Trenton in?', context: 'New Jersey' }), f.fn)
    expect(f.calls[0].body.input).toContain('New Jersey')
  })

  it('502s when Perplexity fails or sends no answer', async () => {
    const env = await makeEnv()
    const down = new Response('{}', { status: 503 })
    expect((await call(env, request('/v1/research', { question: 'q?' }), fakeFetch(down).fn)).body).toEqual({ error: 'upstream', reason: 'research_503' })
    const empty = { ...reply, output: [] }
    expect((await call(env, request('/v1/research', { question: 'q?' }), fakeFetch(empty).fn)).body).toEqual({ error: 'upstream', reason: 'no_answer' })
  })

  it('502s when no research key is set', async () => {
    const r = await call(await makeEnv({ PERPLEXITY_API_KEY: '' }), request('/v1/research', { question: 'q?' }))
    expect(r.body).toEqual({ error: 'upstream', reason: 'research_off' })
  })

  it('400s an empty or long question', async () => {
    const env = await makeEnv()
    expect((await call(env, request('/v1/research', { question: '' }))).body).toEqual({ error: 'bad_request' })
    expect((await call(env, request('/v1/research', { question: 'x'.repeat(501) }))).body).toEqual({ error: 'bad_request' })
  })
})
