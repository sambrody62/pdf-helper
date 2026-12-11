// Loose comparison of two form answers: the same fact written differently counts as equal.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

const plain = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

function isoOf(y: number, m: number, d: number): string | null {
  if (y < 100) y += y < 50 ? 2000 : 1900
  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null
  return date.toISOString().slice(0, 10)
}

const monthOf = (word: string) => MONTHS.indexOf(word.slice(0, 3)) + 1

/** A date written as MM/DD/YYYY, YYYY-MM-DD, "March 3, 2025" or "3 March 2025" → YYYY-MM-DD. */
export function toIsoDate(raw: string): string | null {
  const s = plain(raw).replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim()
  let m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/.exec(plain(raw))
  if (m) return isoOf(+m[3], +m[1], +m[2])
  m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(plain(raw))
  if (m) return isoOf(+m[1], +m[2], +m[3])
  m = /^([a-z]+) (\d{1,2}) (\d{4})$/.exec(s)
  if (m && monthOf(m[1]) > 0) return isoOf(+m[3], monthOf(m[1]), +m[2])
  m = /^(\d{1,2}) ([a-z]+) (\d{4})$/.exec(s)
  if (m && monthOf(m[2]) > 0) return isoOf(+m[3], monthOf(m[2]), +m[1])
  return null
}

/** Digits of a phone number, without a leading US 1. Null if it doesn't look like one. */
function phoneDigits(s: string): string | null {
  if (!/^[\d\s().+-]+$/.test(s)) return null
  const d = s.replace(/\D/g, '')
  if (d.length < 7) return null
  return d.length === 11 && d.startsWith('1') ? d.slice(1) : d
}

/** An amount like "$1,250.00" → 1250. Null if it isn't money-shaped. */
function money(s: string): number | null {
  const t = s.trim()
  // A leading 0 (ZIP codes, IDs) is not an amount.
  if (!/^\$?\s?-?[\d,]*\d(\.\d{1,2})?$/.test(t) || /^0\d/.test(t)) return null
  return Number(t.replace(/[$,\s]/g, ''))
}

/** "Sampleton, Jamie Lee" → "jamie lee sampleton". Null unless there is exactly one comma. */
function unswapped(s: string): string | null {
  const parts = s.split(',')
  return parts.length === 2 ? plain(`${parts[1]} ${parts[0]}`) : null
}

/** True when two answers say the same thing. */
export function sameAnswer(a: string | boolean, b: string | boolean): boolean {
  const x = plain(String(a))
  const y = plain(String(b))
  if (x === y) return true
  if (unswapped(x) === y || unswapped(y) === x) return true
  const dx = toIsoDate(x)
  if (dx && dx === toIsoDate(y)) return true
  const px = phoneDigits(x)
  if (px && px === phoneDigits(y)) return true
  const mx = money(x)
  return mx !== null && mx === money(y)
}
