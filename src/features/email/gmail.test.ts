import { afterEach, describe, expect, it, vi } from 'vitest'
import { sendGmail, GMAIL_SEND_URL } from './gmail'
import { EmailError } from './errors'

function mockFetch(impl: () => Promise<Response>) {
  const fn = vi.fn(impl)
  vi.stubGlobal('fetch', fn)
  return fn
}

async function kindOf(p: Promise<unknown>): Promise<string> {
  try {
    await p
    return 'none'
  } catch (e) {
    return e instanceof EmailError ? e.kind : 'other'
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('sendGmail', () => {
  it('posts the raw message with the token', async () => {
    const fetch = mockFetch(async () => new Response('{"id":"1"}', { status: 200 }))
    await sendGmail('tok', 'abc')
    expect(fetch).toHaveBeenCalledWith(GMAIL_SEND_URL, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw: 'abc' }),
    })
    expect(GMAIL_SEND_URL).toBe('https://gmail.googleapis.com/gmail/v1/users/me/messages/send')
  })

  it('says the sign-in ran out on 401', async () => {
    mockFetch(async () => new Response('', { status: 401 }))
    expect(await kindOf(sendGmail('t', 'r'))).toBe('expired')
  })

  it('says too big on 413', async () => {
    mockFetch(async () => new Response('', { status: 413 }))
    expect(await kindOf(sendGmail('t', 'r'))).toBe('tooBig')
  })

  it('says offline when the network fails', async () => {
    mockFetch(async () => { throw new TypeError('Failed to fetch') })
    expect(await kindOf(sendGmail('t', 'r'))).toBe('offline')
  })

  it('says it failed for other errors', async () => {
    mockFetch(async () => new Response('', { status: 500 }))
    expect(await kindOf(sendGmail('t', 'r'))).toBe('failed')
  })

  it('says permission is missing on 403', async () => {
    mockFetch(async () => new Response('', { status: 403 }))
    expect(await kindOf(sendGmail('t', 'r'))).toBe('noPermission')
  })
})
