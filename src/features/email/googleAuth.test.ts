import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearToken, getToken, loadGis, GIS_URL, GMAIL_SCOPE } from './googleAuth'
import { EmailError } from './errors'

type Config = {
  client_id: string
  scope: string
  callback: (r: { access_token?: string; expires_in?: number; error?: string; scope?: string }) => void
  error_callback: (e: { type: string }) => void
}

let configs: Config[] = []
let respond: (c: Config) => void

function installFakeGoogle() {
  const g = {
    accounts: {
      oauth2: {
        initTokenClient: (c: Config) => {
          configs.push(c)
          return { requestAccessToken: () => respond(c) }
        },
      },
    },
  }
  ;(window as unknown as { google?: unknown }).google = g
}

async function kindOf(p: Promise<unknown>) {
  try { await p; return 'none' } catch (e) { return e instanceof EmailError ? e.kind : 'other' }
}

beforeEach(() => {
  configs = []
  respond = c => c.callback({ access_token: 'tok1', expires_in: 3600 })
  installFakeGoogle()
})

afterEach(() => {
  clearToken()
  delete (window as unknown as { google?: unknown }).google
  document.head.querySelectorAll('script').forEach(s => s.remove())
  vi.useRealTimers()
})

describe('getToken', () => {
  it('asks Google for send-only access with the client id', async () => {
    expect(await getToken('cid')).toBe('tok1')
    expect(configs[0].client_id).toBe('cid')
    expect(configs[0].scope).toBe(GMAIL_SCOPE)
    expect(GMAIL_SCOPE).toBe('https://www.googleapis.com/auth/gmail.send')
  })

  it('keeps the token in memory until it is close to running out', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    await getToken('cid')
    await getToken('cid')
    expect(configs).toHaveLength(1)
    vi.setSystemTime(Date.now() + 3600_000)
    respond = c => c.callback({ access_token: 'tok2', expires_in: 3600 })
    expect(await getToken('cid')).toBe('tok2')
  })

  it('asks again after clearToken', async () => {
    await getToken('cid')
    clearToken()
    await getToken('cid')
    expect(configs).toHaveLength(2)
  })

  it('reports a closed sign-in window as cancelled', async () => {
    respond = c => c.error_callback({ type: 'popup_closed' })
    expect(await kindOf(getToken('cid'))).toBe('cancelled')
  })

  it('reports a blocked window', async () => {
    respond = c => c.error_callback({ type: 'popup_failed_to_open' })
    expect(await kindOf(getToken('cid'))).toBe('popupBlocked')
  })

  it('reports a refused permission as cancelled', async () => {
    respond = c => c.callback({ error: 'access_denied' })
    expect(await kindOf(getToken('cid'))).toBe('cancelled')
  })

  it('does not keep a sign-in where the "send email" box was left unticked', async () => {
    respond = c => c.callback({ access_token: 'tok', expires_in: 3600, scope: 'email profile' })
    expect(await kindOf(getToken('cid'))).toBe('noPermission')
    respond = c => c.callback({ access_token: 'tok2', expires_in: 3600, scope: `email ${GMAIL_SCOPE}` })
    expect(await getToken('cid')).toBe('tok2')
    expect(configs).toHaveLength(2)
  })
})

describe('loadGis', () => {
  it('adds the Google script once and waits for it', async () => {
    delete (window as unknown as { google?: unknown }).google
    const p1 = loadGis()
    const p2 = loadGis()
    const scripts = document.head.querySelectorAll(`script[src="${GIS_URL}"]`)
    expect(scripts).toHaveLength(1)
    installFakeGoogle()
    scripts[0].dispatchEvent(new Event('load'))
    await expect(p1).resolves.toBeDefined()
    await expect(p2).resolves.toBeDefined()
  })

  it('says offline when the script cannot load, and tries again next time', async () => {
    delete (window as unknown as { google?: unknown }).google
    const p = loadGis()
    document.head.querySelector('script')!.dispatchEvent(new Event('error'))
    expect(await kindOf(p)).toBe('offline')
    loadGis()
    expect(document.head.querySelectorAll(`script[src="${GIS_URL}"]`)).toHaveLength(1)
  })
})
