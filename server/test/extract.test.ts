import { describe, it, expect } from 'vitest'
import { call, claudeReply, fakeFetch, makeEnv, request } from './helpers'

const facts = { facts: [{ text: 'Case number: 2025FA1', page: 1 }, { text: 'SSN: [SSN on file]', page: 0 }, { text: '  ', page: 2 }] }

describe('/v1/extract', () => {
  it('reads facts from text and drops empty ones and unknown pages', async () => {
    const f = fakeFetch(claudeReply(facts))
    const r = await call(await makeEnv(), request('/v1/extract', { title: 'Notice', text: 'Case number 2025FA1' }), f.fn)
    expect(r.status).toBe(200)
    expect(r.body).toEqual({ facts: [{ text: 'Case number: 2025FA1', page: 1 }, { text: 'SSN: [SSN on file]' }] })
    const sent = f.calls[0].body
    expect(sent.model).toBe('claude-sonnet-5-5')
    expect(JSON.stringify(sent.system)).toMatch(/\[SSN on file\]/)
    expect(JSON.stringify(sent.messages)).toContain('Case number 2025FA1')
    expect((sent.output_config as { format: { type: string } }).format.type).toBe('json_schema')
  })

  it('sends page images as JPEG image blocks', async () => {
    const f = fakeFetch(claudeReply({ facts: [] }))
    const img = btoa('fake-jpeg-bytes')
    await call(await makeEnv(), request('/v1/extract', { title: 'Scan', images: [img, img] }), f.fn)
    const content = (f.calls[0].body.messages as { content: { type: string; source?: { media_type: string; data: string } }[] }[])[0].content
    const images = content.filter(b => b.type === 'image')
    expect(images).toHaveLength(2)
    expect(images[0].source).toEqual({ type: 'base64', media_type: 'image/jpeg', data: img })
  })

  it('asks for no page transcription when there are no images', async () => {
    const f = fakeFetch(claudeReply(facts))
    const r = await call(await makeEnv(), request('/v1/extract', { title: 'Notice', text: 'Case number 2025FA1' }), f.fn)
    expect(r.body).not.toHaveProperty('pages')
    const schema = (f.calls[0].body.output_config as { format: { schema: { required: string[] } } }).format.schema
    expect(schema.required).toEqual(['facts'])
  })

  it('returns a plain transcription of each image page, with private numbers hidden', async () => {
    const pages = [
      { page: 1, text: 'Pay stub. Employee SSN: [SSN on file]' },
      { page: 2, text: 'Old card 123-45-6789 and 123 45 6789' },
      { page: 0, text: 'no page' },
      { page: 3, text: '  ' },
    ]
    const f = fakeFetch(claudeReply({ facts: [], pages }))
    const img = btoa('fake-jpeg-bytes')
    const r = await call(await makeEnv(), request('/v1/extract', { title: 'Scan', images: [img, img] }), f.fn)
    expect(r.body).toEqual({
      facts: [],
      pages: [
        { page: 1, text: 'Pay stub. Employee SSN: [SSN on file]' },
        { page: 2, text: 'Old card [SSN on file] and [SSN on file]' },
      ],
    })
    const sent = f.calls[0].body
    const schema = (sent.output_config as { format: { schema: { required: string[] } } }).format.schema
    expect(schema.required).toEqual(['facts', 'pages'])
    expect(JSON.stringify(sent.system)).toMatch(/- pages[^"]*transcription/i)
    expect(JSON.stringify(sent.messages)).toMatch(/write out each page/i)
  })

  it('400s with no text and no images, or a bad image', async () => {
    const env = await makeEnv()
    expect((await call(env, request('/v1/extract', { title: 'x' }))).body).toEqual({ error: 'bad_request' })
    expect((await call(env, request('/v1/extract', { title: 'x', images: ['not base64!'] }))).body).toEqual({ error: 'bad_request' })
  })

  it('413s more than 8 images or an image over 1.5 MB', async () => {
    const env = await makeEnv()
    const small = btoa('x')
    expect((await call(env, request('/v1/extract', { title: 'x', images: Array(9).fill(small) }))).status).toBe(413)
    const big = 'A'.repeat(2_100_000)
    expect((await call(env, request('/v1/extract', { title: 'x', images: [big] }))).body).toEqual({ error: 'too_big' })
  })
})
