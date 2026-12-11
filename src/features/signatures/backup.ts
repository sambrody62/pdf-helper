import type { NewSignature, SavedSignature } from './types'

const APP = 'pdf-helper-signatures'
const VERSION = 1
const BAD = "This file isn't a signature backup. Pick the .json file you saved with \"Back up my signatures\"."

export type BackupResult = { ok: true; signatures: NewSignature[] } | { ok: false; message: string }

/** The text of a backup file for these signatures. */
export function makeBackup(list: SavedSignature[]): string {
  const signatures: NewSignature[] = list.map(({ name, dataUrl, aspect, created }) => ({ name, dataUrl, aspect, created }))
  return JSON.stringify({ app: APP, version: VERSION, signatures })
}

function isSignature(v: unknown): v is NewSignature {
  if (typeof v !== 'object' || v === null) return false
  const s = v as Record<string, unknown>
  return typeof s.name === 'string'
    && typeof s.dataUrl === 'string' && s.dataUrl.startsWith('data:image/png;base64,')
    && typeof s.aspect === 'number' && Number.isFinite(s.aspect) && s.aspect > 0
    && typeof s.created === 'string'
}

/** Read a backup file's text, checking every signature in it. */
export function readBackup(text: string): BackupResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, message: BAD }
  }
  const b = parsed as { app?: unknown; signatures?: unknown } | null
  if (!b || b.app !== APP || !Array.isArray(b.signatures) || !b.signatures.every(isSignature)) {
    return { ok: false, message: BAD }
  }
  const signatures = b.signatures.map(({ name, dataUrl, aspect, created }) => ({ name, dataUrl, aspect, created }))
  return { ok: true, signatures }
}
