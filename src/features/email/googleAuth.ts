import { EmailError } from './errors'

export const GIS_URL = 'https://accounts.google.com/gsi/client'
export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.send'

interface TokenResponse { access_token?: string; expires_in?: number; error?: string; scope?: string }
interface TokenClientConfig {
  client_id: string
  scope: string
  callback: (r: TokenResponse) => void
  error_callback: (e: { type: string }) => void
}
interface Gis {
  accounts: { oauth2: { initTokenClient: (c: TokenClientConfig) => { requestAccessToken: () => void } } }
}

const gis = () => (window as unknown as { google?: Gis }).google

/** Load Google's sign-in script on demand (once). */
export function loadGis(): Promise<Gis> {
  const ready = gis()
  if (ready?.accounts?.oauth2) return Promise.resolve(ready)
  let script = document.head.querySelector<HTMLScriptElement>(`script[src="${GIS_URL}"]`)
  if (!script) {
    script = document.createElement('script')
    script.src = GIS_URL
    script.async = true
    document.head.appendChild(script)
  }
  const el = script
  return new Promise((resolve, reject) => {
    el.addEventListener('load', () => {
      const g = gis()
      if (g) resolve(g)
      else reject(new EmailError('offline'))
    })
    el.addEventListener('error', () => {
      el.remove()
      reject(new EmailError('offline'))
    })
  })
}

/** Kept in memory only; gone when the app closes. */
let cached: { token: string; expiresAt: number } | null = null
const EARLY_MS = 60_000

export function clearToken(): void {
  cached = null
}

/** A Gmail send token, asking her to sign in when there is none or it ran out. */
export async function getToken(clientId: string): Promise<string> {
  if (cached && Date.now() < cached.expiresAt - EARLY_MS) return cached.token
  const google = await loadGis()
  return new Promise((resolve, reject) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: GMAIL_SCOPE,
      callback: r => {
        if (r.error || !r.access_token) return reject(new EmailError('cancelled'))
        // Google lets her untick "send email"; that token can't send, so don't keep it.
        if (r.scope !== undefined && !r.scope.split(' ').includes(GMAIL_SCOPE)) return reject(new EmailError('noPermission'))
        cached = { token: r.access_token, expiresAt: Date.now() + (r.expires_in ?? 3600) * 1000 }
        resolve(r.access_token)
      },
      error_callback: e => reject(new EmailError(e.type === 'popup_failed_to_open' ? 'popupBlocked' : 'cancelled')),
    })
    client.requestAccessToken()
  })
}
