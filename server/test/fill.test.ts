import { describe, it, expect } from 'vitest'
import { sonnetWorstCase } from '../src/spend'
import { call, claudeReply, fakeFetch, makeEnv, request } from './helpers'

const fields = [
  { name: 'case', type: 'text', page: 1, label: 'Case number' },
  { name: 'ssn', type: 'text', page: 1, label: 'SSN' },
  { name: 'county', type: 'text', page: 1, label: 'County' },
]
const body = {
  fields,
  details: { name: 'Jane Doe', ssn: '[SSN]' },
  facts: [{ id: 'd1-1', text: 'Case number: 2025FA1', source: 'Notice' }],
  answers: [],
}
const answer = {
  answers: [
    { id: 'f1', value: '2025FA1', source: 'k1' },
    { id: 'f2', value: '[SSN]', source: 'details' },
  ],
  unsure: [],
  questions: [{ text: 'What county is the court in?', boxes: ['f3'], help: 'It is on the notice.', researchable: true }],
}

describe('/v1/fill', () => {
  it('asks Sonnet with the shared prompt and a JSON schema, and returns the contract shape', async () => {
    const f = fakeFetch(claudeReply(answer))
    const r = await call(await makeEnv(), request('/v1/fill', body), f.fn)
    expect(r.status).toBe(200)
    expect(r.body).toEqual({
      values: { case: '2025FA1', ssn: '[SSN]' },
      sources: { case: 'd1-1', ssn: 'details' },
      unsure: [],
      questions: [{ id: 'q1', text: 'What county is the court in?', fields: ['county'], help: 'It is on the notice.', researchable: true }],
    })
    const sent = f.calls[0]
    expect(sent.url).toMatch(/api\.anthropic\.com\/v1\/messages/)
    expect(sent.headers.get('authorization')).toBe('Bearer sk-test')
    expect(sent.headers.get('anthropic-beta')).toContain('server-side-fallback')
    expect(sent.body.fallbacks).toEqual([{ model: 'claude-sonnet-5' }])
    expect(sent.body.model).toBe('claude-sonnet-5-5')
    expect(sent.body.tool_choice).toBeUndefined()
    const oc = sent.body.output_config as { format: { type: string; schema: { required: string[] } } }
    expect(oc.format.type).toBe('json_schema')
    expect(oc.format.schema.required).toEqual(['answers', 'unsure', 'questions'])
    const user = JSON.stringify(sent.body.messages)
    expect(user).toContain('[SSN]')
    expect(user).toContain('Case number: 2025FA1')
  })

  it('sends back the options of a required choice as plain choices, cleaned', async () => {
    const choice = { text: 'Which side are you on?', boxes: ['f3'], help: '', researchable: false, search: '', choices: [' Petitioner ', 'Respondent', 'Respondent', 3] }
    const r = await call(await makeEnv(), request('/v1/fill', body), fakeFetch(claudeReply({ ...answer, questions: [choice] })).fn)
    expect((r.body as { questions: unknown[] }).questions).toEqual([
      { id: 'q1', text: 'Which side are you on?', fields: ['county'], help: '', researchable: false, choices: ['Petitioner', 'Respondent'] },
    ])
  })

  it('adds the cost of the call to the day total', async () => {
    const env = await makeEnv()
    await call(env, request('/v1/fill', body), fakeFetch(claudeReply(answer)).fn)
    // 1000 in x $2/M + 500 out x $10/M
    expect(Number(env.store.map.get('spend:2026-12-11'))).toBeCloseTo(0.007, 6)
  })

  it('refuses with cap when the day total would go over the cap, without calling the AI', async () => {
    const env = await makeEnv()
    env.store.map.set('spend:2026-12-11', '1.95')
    const f = fakeFetch(claudeReply(answer))
    const r = await call(env, request('/v1/fill', body), f.fn)
    expect(r.status).toBe(429)
    expect(r.body).toEqual({ error: 'cap' })
    expect(f.calls).toHaveLength(0)
  })

  it('lets no more calls reach the AI at once than the cap can pay for', async () => {
    const env = await makeEnv()
    const f = fakeFetch(claudeReply(answer))
    // Every AI call is still running when the others arrive.
    const slow = (async (...a: Parameters<typeof fetch>) => {
      await new Promise(r => setTimeout(r, 50))
      return f.fn(...a)
    }) as typeof fetch
    const results = await Promise.all(Array.from({ length: 40 }, (_, i) =>
      call(env, request('/v1/fill', body, { ip: `10.0.0.${i}` }), slow)))
    const b = f.calls[0].body as { system: { text: string }[]; messages: { content: { text: string }[] }[]; output_config: { format: { schema: unknown } } }
    const chars = b.system[0].text.length + b.messages[0].content[0].text.length + JSON.stringify(b.output_config.format.schema).length
    expect(f.calls.length).toBeLessThanOrEqual(Math.floor(2 / sonnetWorstCase(chars, 16000)))
    expect(results.filter(r => r.status === 429).length).toBe(40 - f.calls.length)
  })

  it('gives back the held amount when the AI call fails before any work', async () => {
    const env = await makeEnv()
    const down = new Response(JSON.stringify({ type: 'error', error: { type: 'api_error', message: 'x' } }), { status: 500, headers: { 'content-type': 'application/json' } })
    await call(env, request('/v1/fill', body), fakeFetch(down).fn)
    expect(Number(env.store.map.get('spend:2026-12-11') ?? 0)).toBe(0)
  })

  it('uses a new total on a new UTC day', async () => {
    const env = await makeEnv()
    env.store.map.set('spend:2026-12-10', '5')
    const r = await call(env, request('/v1/fill', body), fakeFetch(claudeReply(answer)).fn)
    expect(r.status).toBe(200)
  })

  it('502s with a reason on a refusal or a cut-off answer, and still counts the spend', async () => {
    const env = await makeEnv()
    const refused = await call(env, request('/v1/fill', body), fakeFetch(claudeReply({}, { stop_reason: 'refusal', content: [] })).fn)
    expect(refused.status).toBe(502)
    expect(refused.body).toEqual({ error: 'upstream', reason: 'refusal' })
    const cut = await call(env, request('/v1/fill', body), fakeFetch(claudeReply({}, { stop_reason: 'max_tokens' })).fn)
    expect(cut.body).toEqual({ error: 'upstream', reason: 'max_tokens' })
    expect(Number(env.store.map.get('spend:2026-12-11'))).toBeCloseTo(0.014, 6)
  })

  it('502s when the AI service itself fails', async () => {
    const down = new Response(JSON.stringify({ type: 'error', error: { type: 'api_error', message: 'x' } }), { status: 500, headers: { 'content-type': 'application/json' } })
    const r = await call(await makeEnv(), request('/v1/fill', body), fakeFetch(down).fn)
    expect(r.status).toBe(502)
    expect(r.body).toMatchObject({ error: 'upstream', reason: 'api_500' })
  })

  it('400s bad bodies', async () => {
    const env = await makeEnv()
    const bad = [
      { ...body, fields: [] },
      { ...body, fields: [{ name: 'a', type: 'weird', page: 1 }] },
      { ...body, fields: [{ name: 't', type: 'text', page: 1, readOnly: true }] },
      { ...body, details: { a: 1 } },
      { ...body, facts: [{ id: 1, text: 'x', source: 's' }] },
      { ...body, answers: 'no' },
    ]
    for (const b of bad) expect((await call(env, request('/v1/fill', b))).body).toEqual({ error: 'bad_request' })
  })

  it('413s more than 600 boxes or 300 facts', async () => {
    const env = await makeEnv()
    const many = Array.from({ length: 601 }, (_, i) => ({ name: `b${i}`, type: 'text', page: 1 }))
    expect((await call(env, request('/v1/fill', { ...body, fields: many }))).status).toBe(413)
    const facts = Array.from({ length: 301 }, (_, i) => ({ id: `x${i}`, text: 't', source: 's' }))
    expect((await call(env, request('/v1/fill', { ...body, facts }))).status).toBe(413)
  })
})

describe('/v1/fill with form instructions and paper excerpts', () => {
  const sectioned = [
    { name: 'case', type: 'text', page: 1, label: 'Case number', section: 'Part 1. The case' },
    { name: 'support', type: 'text', page: 2, label: 'Support paid', section: 'Part 2. Money' },
  ]
  const more = {
    fields: sectioned,
    details: {},
    facts: [],
    answers: [],
    instructions: [{ title: 'Form instructions', text: 'Write the case number from your court papers.', page: 2 }],
    excerpts: [{ id: 'order-p3-1', text: 'Father pays $400 a month.', source: 'Court order', page: 3 }],
  }
  const reply = {
    answers: [{ id: 'f1', value: 'N/A', source: 'instructions' }, { id: 'f2', value: '400', source: 'e1' }],
    unsure: [],
    questions: [{ text: 'How often is it paid?', boxes: ['f2'], help: '', researchable: false, search: '' }],
  }

  it('sends them as data blocks and maps sources and question sections back', async () => {
    const f = fakeFetch(claudeReply(reply))
    const r = await call(await makeEnv(), request('/v1/fill', more), f.fn)
    expect(r.status).toBe(200)
    expect(r.body).toEqual({
      values: { case: 'N/A', support: '400' },
      sources: { case: 'instructions', support: 'order-p3-1' },
      unsure: [],
      questions: [{ id: 'q1', text: 'How often is it paid?', fields: ['support'], help: '', researchable: false, section: 'Part 2. Money' }],
    })
    const user = JSON.stringify(f.calls[0].body.messages)
    expect(user).toContain('<instruction title=\\"Form instructions\\" page=\\"2\\">')
    expect(user).toContain('<excerpt id=\\"e1\\" source=\\"Court order\\" page=\\"3\\">')
  })

  it("sends the person's typed notes in their own notes block", async () => {
    const f = fakeFetch(claudeReply(reply))
    const notes = [{ title: 'Your note', text: 'Use my maiden name.', kind: 'note' }, ...more.instructions]
    expect((await call(await makeEnv(), request('/v1/fill', { ...more, instructions: notes }), f.fn)).status).toBe(200)
    const user = JSON.stringify(f.calls[0].body.messages)
    expect(user).toContain('<notes>\\n<note title=\\"Your note\\">Use my maiden name.</note>\\n</notes>')
    expect(user).toContain('<instruction title=\\"Form instructions\\" page=\\"2\\">')
  })

  it('400s bad instructions or excerpts, and passages that are too long', async () => {
    const env = await makeEnv()
    const bad = [
      { ...more, instructions: [{ title: 'x', text: 'y', kind: 'rules' }] },
      { ...more, instructions: 'no' },
      { ...more, instructions: [{ title: 'x' }] },
      { ...more, instructions: [{ title: 'x', text: 'y', page: 0 }] },
      { ...more, instructions: [{ title: 'x', text: 'y'.repeat(1501) }] },
      { ...more, excerpts: [{ id: 'a', text: 'y', source: 's', page: 1.5 }] },
      { ...more, excerpts: [{ id: 'a', text: 'y'.repeat(801), source: 's' }] },
      { ...more, excerpts: [{ text: 'y', source: 's' }] },
    ]
    for (const b of bad) expect((await call(env, request('/v1/fill', b))).body).toEqual({ error: 'bad_request' })
  })

  it('413s more than 40 instruction passages or 20 excerpts', async () => {
    const env = await makeEnv()
    const instructions = Array.from({ length: 41 }, () => ({ title: 't', text: 'x' }))
    expect((await call(env, request('/v1/fill', { ...more, instructions }))).status).toBe(413)
    const excerpts = Array.from({ length: 21 }, (_, i) => ({ id: `x${i}`, text: 't', source: 's' }))
    expect((await call(env, request('/v1/fill', { ...more, excerpts }))).status).toBe(413)
  })
})
