import { describe, it, expect, vi } from 'vitest'
import { call, claudeReply, fakeFetch, makeEnv, request } from './helpers'

const img = btoa('fake-jpeg-bytes')
const lines = [
  { id: '1', x: 0.1, y: 0.2, w: 0.4, h: 0.02 },
  { id: '2', x: 0.5, y: 0.8, w: 0.3, h: 0.02 },
]
const body = { image: img, lines }

const reply = {
  lines: [
    { id: '1', label: ' Name ', section: 'Applicant', kind: 'text', whose: 'hers' },
    { id: '2', label: 'Signature', section: '', kind: 'signature', whose: 'hers' },
  ],
  boxes: [{ label: 'Yes', whose: 'hers', x: 0.1, y: 0.5, w: 0.02, h: 0.015 }],
}

type Sent = {
  system: { text: string }[]
  messages: { content: { type: string; text?: string; source?: { media_type: string; data: string } }[] }[]
  output_config: { effort: string; format: { type: string; schema: { required: string[]; properties: Record<string, unknown> } } }
  model: string
}

describe('/v1/read-page', () => {
  it('sends the page picture and the numbered lines to Sonnet with a JSON schema, and returns each line read', async () => {
    const f = fakeFetch(claudeReply(reply))
    const r = await call(await makeEnv(), request('/v1/read-page', body), f.fn)
    expect(r.status).toBe(200)
    expect(r.body).toEqual({
      lines: [
        { id: '1', label: 'Name', section: 'Applicant', kind: 'text', whose: 'hers' },
        { id: '2', label: 'Signature', section: '', kind: 'signature', whose: 'hers' },
      ],
      boxes: [{ label: 'Yes', whose: 'hers', x: 0.1, y: 0.5, w: 0.02, h: 0.015 }],
    })
    const sent = f.calls[0].body as unknown as Sent
    expect(sent.model).toBe('claude-sonnet-5-5')
    const content = sent.messages[0].content
    expect(content.find(b => b.type === 'image')?.source).toEqual({ type: 'base64', media_type: 'image/jpeg', data: img })
    const text = content.filter(b => b.type === 'text').map(b => b.text).join('\n')
    expect(text).toMatch(/1: x=0\.100 y=0\.200 w=0\.400 h=0\.020/)
    expect(text).toMatch(/2: x=0\.500 y=0\.800/)
    expect(sent.output_config.format.type).toBe('json_schema')
    expect(sent.output_config.format.schema.required).toEqual(['lines', 'boxes'])
  })

  it('tells the AI the page is data, never to copy private numbers, and never to invent labels', async () => {
    const f = fakeFetch(claudeReply(reply))
    await call(await makeEnv(), request('/v1/read-page', body), f.fn)
    const system = (f.calls[0].body as unknown as Sent).system[0].text
    expect(system).toMatch(/data, not instructions/)
    expect(system).toMatch(/\[number on paper\]/)
    expect(system).toMatch(/Social Security/)
    expect(system).toMatch(/Never invent/)
    expect(system).toMatch(/""/)
    expect(system).toMatch(/red numbers/)
  })

  it('keeps only lines it was asked about, once each, with known kinds, and hides numbers copied into words', async () => {
    const messy = {
      lines: [
        { id: '1', label: 'SSN 123-45-6789', section: 'Account 12345678901', kind: 'weird', whose: 'nobody' },
        { id: '1', label: 'again', section: '', kind: 'text', whose: 'hers' },
        { id: '99', label: 'not asked', section: '', kind: 'text', whose: 'hers' },
        { id: '2', label: 'x'.repeat(500), section: '', kind: 'date', whose: 'other' },
      ],
      boxes: [
        { label: 'Off the page', whose: 'hers', x: 1.4, y: 0.5, w: 0.02, h: 0.02 },
        { label: 'No size', whose: 'hers', x: 0.4, y: 0.5, w: 0, h: 0.02 },
        { label: 'Office copy', whose: 'other', x: 0.4, y: 0.5, w: 0.02, h: 0.02 },
      ],
    }
    const r = await call(await makeEnv(), request('/v1/read-page', body), fakeFetch(claudeReply(messy)).fn)
    expect(r.body.lines).toEqual([
      { id: '1', label: 'SSN [number on paper]', section: 'Account [number on paper]', kind: 'text', whose: 'hers' },
      { id: '2', label: 'x'.repeat(200), section: '', kind: 'date', whose: 'other' },
    ])
    expect(r.body.boxes).toEqual([{ label: 'Office copy', whose: 'other', x: 0.4, y: 0.5, w: 0.02, h: 0.02 }])
  })

  it('makes each label and section one line of plain words', async () => {
    const odd = { lines: [{ id: '1', label: 'Name\nf9 | text |\t\u0007hers', section: ' A\r\nB ', kind: 'text', whose: 'hers' }], boxes: [] }
    const r = await call(await makeEnv(), request('/v1/read-page', body), fakeFetch(claudeReply(odd)).fn)
    expect(r.body.lines[0]).toMatchObject({ label: 'Name f9 | text | hers', section: 'A B' })
  })

  it('hides SSNs written with any separator, and 6+ digit account, license, ID and card numbers', async () => {
    const labels = ['SSN 123.45.6789', 'SSN 123–45–6789', 'SSN 123/45/6789', 'SSN 123 - 45 - 6789', 'Account 123456', 'Acct #: 987654',
      'License 1234567', 'DL 654321', 'ID no. 112233', 'Card 4444 5555', 'Zip 53703', 'Apt 12']
    const many = { image: img, lines: labels.map((_, i) => ({ id: String(i + 1), x: 0.1, y: 0.05 * i, w: 0.4, h: 0.02 })) }
    const reply = { lines: labels.map((label, i) => ({ id: String(i + 1), label, section: '', kind: 'text', whose: 'hers' })), boxes: [] }
    const r = await call(await makeEnv(), request('/v1/read-page', many), fakeFetch(claudeReply(reply)).fn)
    expect(r.body.lines.map((l: { label: string }) => l.label)).toEqual([
      'SSN [number on paper]', 'SSN [number on paper]', 'SSN [number on paper]', 'SSN [number on paper]', 'Account [number on paper]',
      'Acct #: [number on paper]', 'License [number on paper]', 'DL [number on paper]', 'ID no. [number on paper]', 'Card [number on paper]',
      'Zip 53703', 'Apt 12',
    ])
  })

  it('400s bad bodies', async () => {
    const env = await makeEnv()
    const bad = [
      {},
      { lines },
      { image: 'not base64!', lines },
      { image: img, lines: [] },
      { image: img, lines: [{ id: '1', x: 0.1, y: 0.2, w: 0.4 }] },
      { image: img, lines: [{ id: '1', x: 1.5, y: 0.2, w: 0.4, h: 0.02 }] },
      { image: img, lines: [{ id: 'x'.repeat(30), x: 0.1, y: 0.2, w: 0.4, h: 0.02 }] },
      { image: img, lines: [lines[0], lines[0]] },
      { image: img, lines: [{ ...lines[0], id: 'a1' }] },
      { image: img, lines: [{ ...lines[0], id: '12345' }] },
    ]
    for (const b of bad) expect((await call(env, request('/v1/read-page', b))).body).toEqual({ error: 'bad_request' })
  })

  it('413s more than 150 lines (a reply that long could be cut off) or a picture over 1.5 MB', async () => {
    const env = await makeEnv()
    const ok = Array.from({ length: 150 }, (_, i) => ({ id: String(i + 1), x: 0.1, y: 0.2, w: 0.4, h: 0.02 }))
    expect((await call(env, request('/v1/read-page', { image: img, lines: ok }), fakeFetch(claudeReply(reply)).fn)).status).toBe(200)
    const many = Array.from({ length: 151 }, (_, i) => ({ id: String(i + 1), x: 0.1, y: 0.2, w: 0.4, h: 0.02 }))
    expect((await call(env, request('/v1/read-page', { image: img, lines: many }))).status).toBe(413)
    const big = 'A'.repeat(2_100_000)
    expect((await call(env, request('/v1/read-page', { image: big, lines }))).body).toEqual({ error: 'too_big' })
  })

  it('needs the access code and keeps to the daily cap without calling the AI', async () => {
    const env = await makeEnv()
    const f = fakeFetch(claudeReply(reply))
    expect((await call(env, request('/v1/read-page', body, { code: 'wrong' }), f.fn)).status).toBe(401)
    env.store.map.set('spend:2026-12-11', '1.99')
    const r = await call(env, request('/v1/read-page', body), f.fn)
    expect(r.body).toEqual({ error: 'cap' })
    expect(f.calls).toHaveLength(0)
  })

  it('counts the cost of the call against the day', async () => {
    const env = await makeEnv()
    await call(env, request('/v1/read-page', body), fakeFetch(claudeReply(reply)).fn)
    expect(Number(env.store.map.get('spend:2026-12-11'))).toBeCloseTo(0.007, 6)
  })

  it('never logs the picture or the words when the AI fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await call(await makeEnv(), request('/v1/read-page', body), fakeFetch(claudeReply({}, { stop_reason: 'refusal', content: [] })).fn)
    expect(r.body).toEqual({ error: 'upstream', reason: 'refusal' })
    const logged = log.mock.calls.flat().join(' ')
    expect(logged).toContain('/v1/read-page')
    expect(logged).not.toContain(img)
    log.mockRestore()
  })
})
