import { describe, it, expect, beforeEach, vi } from 'vitest'
import { AiServiceError, check, fill, research, setAccessCode } from './aiService'

const ok = (body: unknown) => Promise.resolve(Response.json(body))
const fail = (status: number, error: string) => Promise.resolve(Response.json({ error }, { status }))

describe('aiService (stub)', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('says it needs a code before sending anything when none is saved', async () => {
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    await expect(fill({ fields: [], details: {}, facts: [], answers: [] })).rejects.toMatchObject({ code: 'code' })
    expect(f).not.toHaveBeenCalled()
  })

  it('sends the saved code and returns the answer', async () => {
    setAccessCode('abc')
    const f = vi.fn(() => ok({ answer: 'Mercer', sources: [] }))
    vi.stubGlobal('fetch', f)
    expect(await research({ question: 'County?' })).toEqual({ answer: 'Mercer', sources: [] })
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/\/v1\/research$/)
    expect(new Headers(init.headers).get('X-Access-Code')).toBe('abc')
  })

  it('turns an error reply into an AiServiceError with its code', async () => {
    setAccessCode('abc')
    vi.stubGlobal('fetch', () => fail(429, 'cap'))
    const err = await fill({ fields: [], details: {}, facts: [], answers: [] }).catch(e => e)
    expect(err).toBeInstanceOf(AiServiceError)
    expect(err.code).toBe('cap')
  })

  it('checks a new code without saving it', async () => {
    vi.stubGlobal('fetch', () => ok({ ok: true }))
    expect(await check('xyz')).toBe(true)
    vi.stubGlobal('fetch', () => fail(401, 'code'))
    expect(await check('bad')).toBe(false)
  })
})
