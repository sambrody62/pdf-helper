// The three handwriting fonts a typed name can be written in. Each is bundled in ./fonts under the
// SIL Open Font License (license file beside it) and declared in signatures.css, so it works offline.

export const STYLES = [
  { id: 'great-vibes', family: 'Great Vibes', label: 'Fancy' },
  { id: 'dancing-script', family: 'Dancing Script', label: 'Neat' },
  { id: 'caveat', family: 'Caveat', label: 'Casual' },
] as const

export type TypedStyle = (typeof STYLES)[number]
export type StyleId = TypedStyle['id']

const KEY = 'pdf-helper.signature-style'

/** The style she picked last time on this device, if any. */
export function lastStyle(): StyleId | null {
  try {
    const id = localStorage.getItem(KEY)
    return STYLES.find(s => s.id === id)?.id ?? null
  } catch {
    return null
  }
}

/** Remember her pick for next time. Blocked storage just means it isn't remembered. */
export function rememberStyle(id: StyleId): void {
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // Storage blocked (private window): nothing to keep.
  }
}
