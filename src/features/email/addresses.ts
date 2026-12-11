export const RECENT_KEY = 'pdf-helper.recent-emails'
const MAX_RECENT = 10

export function isEmail(s: string): boolean {
  return /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(s)
}

/** Split typed text into addresses; good ones join the list, the rest stay typed. */
export function takeAddresses(to: string[], text: string): { to: string[]; leftover: string } {
  const next = [...to]
  const bad: string[] = []
  for (const piece of text.split(/[\s,;]+/).filter(Boolean)) {
    if (!isEmail(piece)) bad.push(piece)
    else if (!next.some(a => a.toLowerCase() === piece.toLowerCase())) next.push(piece)
  }
  return { to: next, leftover: bad.join(' ') }
}

export function loadRecent(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []
  } catch {
    // Storage blocked (SecurityError) or a broken saved list (SyntaxError): start fresh.
    return []
  }
}

/** Put these addresses at the front of the recent list. */
export function rememberRecent(used: string[]): void {
  const seen = new Set<string>()
  const next = [...used, ...loadRecent()].filter(a => {
    const key = a.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next.slice(0, MAX_RECENT)))
  } catch {
    // Storage blocked or full: suggestions are a nice-to-have, so skip saving.
  }
}

export function suggest(recent: string[], typed: string, chosen: string[]): string[] {
  const q = typed.trim().toLowerCase()
  const taken = new Set(chosen.map(a => a.toLowerCase()))
  return recent.filter(a => !taken.has(a.toLowerCase()) && a.toLowerCase().includes(q)).slice(0, 5)
}

export function formatSize(bytes: number): string {
  const kb = bytes / 1024
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`
  return `${(kb / 1024).toFixed(1)} MB`
}

export function sentTo(to: string[]): string {
  const names = to.length > 1 ? `${to.slice(0, -1).join(', ')} and ${to[to.length - 1]}` : to[0]
  return `Sent to ${names}.`
}
