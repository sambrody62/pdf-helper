import { describe, it, expect, vi } from 'vitest'
import { isHelperUp, askForFill, HELPER_URL } from './helperClient'
import type { AiField } from './describeFields'

const ok = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

const fields: AiField[] = [
  { name: 'Name', type: 'text', page: 1 },
  { name: 'Agree', type: 'checkbox', page: 1 },
]

describe('isHelperUp', () => {
  it('is true when /health answers ok', async () => {
    const f = vi.fn(() => ok({ ok: true }))
    expect(await isHelperUp(f)).toBe(true)
    expect(f).toHaveBeenCalledWith(`${HELPER_URL}/health`, expect.anything())
  })

  it('is false when the helper is not running', async () => {
    expect(await isHelperUp(() => Promise.reject(new TypeError('Failed to fetch')))).toBe(false)
    expect(await isHelperUp(() => ok({}, 500))).toBe(false)
  })
})

describe('askForFill', () => {
  it('posts the boxes and details and returns known values only', async () => {
    const f = vi.fn((_url: string, _init?: RequestInit) => ok({ values: { Name: 'L', Agree: true, Extra: 'x', Bad: 3 } }))
    const values = await askForFill(fields, { name: 'L' }, f)
    expect(values).toEqual({ Name: 'L', Agree: true })
    const [url, init] = f.mock.calls[0]
    expect(url).toBe(`${HELPER_URL}/fill`)
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({ fields, details: { name: 'L' } })
  })

  it('never sends or accepts read-only boxes, and passes on section and row', async () => {
    const boxes: AiField[] = [
      { name: 'rent', type: 'text', page: 1, label: 'Rent', section: 'EXPENSES', row: '13a. Rent' },
      { name: 'total', type: 'text', page: 1, label: 'TOTAL', readOnly: true },
    ]
    const f = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(() => ok({ values: { rent: '900', total: '900' } }))
    expect(await askForFill(boxes, {}, f)).toEqual({ rent: '900' })
    expect(JSON.parse(String(f.mock.calls[0][1]?.body)).fields).toEqual([boxes[0]])
  })

  it('shows the AI the words for each choice and turns its pick back into the saved value', async () => {
    const picks: AiField[] = [
      { name: 'state', type: 'choice', page: 1, label: 'State', options: [{ value: 'CA', label: 'California' }] },
      { name: 'status', type: 'radio', page: 1, options: [{ value: '0', label: 'Single' }, { value: '1', label: 'Married' }] },
      { name: 'other', type: 'radio', page: 1, options: [{ value: '0', label: 'Single' }] },
    ]
    const f = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
      () => ok({ values: { state: 'California', status: 'Married', other: 'Nope' } }))
    expect(await askForFill(picks, {}, f)).toEqual({ state: 'CA', status: '1' })
    const sent = JSON.parse(String(f.mock.calls[0][1]?.body)).fields
    expect(sent).toEqual([
      { name: 'state', type: 'choice', page: 1, label: 'State', options: ['California'] },
      { name: 'status', type: 'radio', page: 1, options: ['Single', 'Married'] },
      { name: 'other', type: 'radio', page: 1, options: ['Single'] },
    ])
  })

  it('gives a plain message when the helper is off', async () => {
    await expect(askForFill(fields, {}, () => Promise.reject(new TypeError('x'))))
      .rejects.toThrow(/AI helper isn't running/)
  })

  it('gives a plain message when the AI fails', async () => {
    await expect(askForFill(fields, {}, () => ok({ error: 'codex failed' }, 502)))
      .rejects.toThrow(/AI couldn't fill/)
  })

  it('tells her how to turn the helper on in plain words', async () => {
    const err = await askForFill(fields, {}, () => Promise.reject(new TypeError('x'))).catch(e => e as Error)
    expect(err.message).toMatch(/Terminal app/)
    expect(err.message).not.toMatch(/Linux|restart/i)
  })

  it('says the form is too big, with no point trying again', async () => {
    const err = await askForFill(fields, {}, () => ok({ error: 'too many boxes' }, 413)).catch(e => e as Error)
    expect(err.message).toMatch(/too big for the AI/)
    expect((err as Error & { canRetry?: boolean }).canRetry).toBe(false)
  })

  it('cancels the request when the caller cancels', async () => {
    const stop = new AbortController()
    let seen: AbortSignal | undefined
    const f = vi.fn((_url: string, init?: RequestInit) => {
      seen = init?.signal ?? undefined
      return new Promise<Response>(() => {})
    })
    void askForFill(fields, {}, f, stop.signal).catch(() => {})
    expect(seen?.aborted).toBe(false)
    stop.abort()
    expect(seen?.aborted).toBe(true)
  })
})
