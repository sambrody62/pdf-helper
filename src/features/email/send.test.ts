import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sendPdfEmail, MAX_ATTACHMENT_BYTES } from './send'
import { EmailError } from './errors'
import { getToken, clearToken } from './googleAuth'
import { sendGmail } from './gmail'
import { loadRecent } from './addresses'

vi.mock('./googleAuth', () => ({ getToken: vi.fn(), clearToken: vi.fn() }))
vi.mock('./gmail', () => ({ sendGmail: vi.fn() }))

const mail = {
  to: ['a@x.com'],
  subject: 'Lease',
  note: 'Here it is',
  filename: 'lease.pdf',
  pdfBytes: new Uint8Array([1, 2, 3]),
  clientId: 'cid',
}

async function kindOf(p: Promise<unknown>) {
  try { await p; return 'none' } catch (e) { return e instanceof EmailError ? e.kind : 'other' }
}

beforeEach(() => {
  vi.mocked(getToken).mockResolvedValue('tok')
  vi.mocked(sendGmail).mockResolvedValue()
})

afterEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('sendPdfEmail', () => {
  it('signs in, sends the message and remembers who it went to', async () => {
    await sendPdfEmail(mail)
    expect(getToken).toHaveBeenCalledWith('cid')
    const [token, raw] = vi.mocked(sendGmail).mock.calls[0]
    expect(token).toBe('tok')
    expect(raw).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(loadRecent()).toEqual(['a@x.com'])
  })

  it('says email is not set up when there is no client id', async () => {
    expect(await kindOf(sendPdfEmail({ ...mail, clientId: '' }))).toBe('notSetUp')
    expect(getToken).not.toHaveBeenCalled()
  })

  it('says offline before trying to sign in', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    expect(await kindOf(sendPdfEmail(mail))).toBe('offline')
    expect(getToken).not.toHaveBeenCalled()
  })

  it('refuses attachments over 25 MB before signing in', async () => {
    const big = { ...mail, pdfBytes: new Uint8Array(MAX_ATTACHMENT_BYTES + 1) }
    expect(await kindOf(sendPdfEmail(big))).toBe('tooBig')
    expect(getToken).not.toHaveBeenCalled()
  })

  it('forgets the sign-in when Gmail says it ran out', async () => {
    vi.mocked(sendGmail).mockRejectedValue(new EmailError('expired'))
    expect(await kindOf(sendPdfEmail(mail))).toBe('expired')
    expect(clearToken).toHaveBeenCalled()
    expect(loadRecent()).toEqual([])
  })

  it('passes a cancelled sign-in through', async () => {
    vi.mocked(getToken).mockRejectedValue(new EmailError('cancelled'))
    expect(await kindOf(sendPdfEmail(mail))).toBe('cancelled')
    expect(sendGmail).not.toHaveBeenCalled()
  })
})
