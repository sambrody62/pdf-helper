import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AiServiceError, readPage, setAccessCode } from './aiService'

const BASE = 'https://ai.example.com'
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const fetchOnce = (r: Response) => vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => r)

beforeEach(() => {
  vi.stubEnv('VITE_AI_SERVICE_URL', BASE)
  localStorage.clear()
  setAccessCode('secret-1')
})
afterEach(() => vi.unstubAllEnvs())

const req = { image: 'AAA', lines: [{ id: '1', x: 0.1, y: 0.2, w: 0.3, h: 0.02 }] }

describe('readPage', () => {
  it('sends the page picture and lines with the code, and keeps only well-formed readings', async () => {
    const f = fetchOnce(json(200, {
      lines: [{ id: '1', label: 'Name', section: '', kind: 'text', whose: 'hers' }, { id: '2', label: 'x', kind: 'odd' }],
      boxes: [{ label: 'Yes', whose: 'hers', x: 0.1, y: 0.2, w: 0.02, h: 0.02 }, { label: 'bad' }],
    }))
    const out = await readPage(req, { fetch: f })
    expect(out).toEqual({
      lines: [{ id: '1', label: 'Name', section: '', kind: 'text', whose: 'hers' }],
      boxes: [{ label: 'Yes', whose: 'hers', x: 0.1, y: 0.2, w: 0.02, h: 0.02 }],
    })
    const [url, init] = f.mock.calls[0]
    expect(url).toBe(`${BASE}/v1/read-page`)
    expect(JSON.parse(String(init!.body))).toEqual(req)
    expect((init!.headers as Record<string, string>)['X-Access-Code']).toBe('secret-1')
  })

  it('needs the access code first, and says so plainly when the reply is not a reading', async () => {
    setAccessCode(null)
    await expect(readPage(req, { fetch: fetchOnce(json(200, {})) })).rejects.toMatchObject({ code: 'code' })
    setAccessCode('secret-1')
    const e = await readPage(req, { fetch: fetchOnce(json(200, { nope: 1 })) }).catch(x => x)
    expect(e).toBeInstanceOf(AiServiceError)
    expect(e.code).toBe('upstream')
  })
})
