import { formatDate } from '../../shared/detailValues'
import {
  EMPTY_PERSON, fullAddress, fullName, parseAddress, parseBirthday, splitName, type PersonDetails,
} from '../../shared/personDetails'

/**
 * Her saved info, in parts, plus free "Other things to know". Kept on this device only.
 * The SSN, EIN and driver's license never leave this device: the AI gets placeholders (see privateNumbers).
 */
export interface MyDetails extends PersonDetails {
  other: string
}

export const EMPTY_DETAILS: MyDetails = { ...EMPTY_PERSON, other: '' }

const KEY = 'pdf-helper.my-details'

const ISO = /^\d{4}-\d{2}-\d{2}$/
const str = (raw: Record<string, unknown>, key: string) => (typeof raw[key] === 'string' ? (raw[key] as string) : '')

/** Details saved before they were split into parts: one-line name, address and birthday. */
function fromOldShape(raw: Record<string, unknown>, out: MyDetails): MyDetails {
  const name = str(raw, 'name')
  const address = str(raw, 'address')
  // The old birthday was free text; the new one is always YYYY-MM-DD.
  const birthday = ISO.test(out.birthday) ? '' : out.birthday
  const d = { ...out }
  if (name && !d.firstName && !d.lastName) Object.assign(d, splitName(name))
  if (address && !d.street && !d.city) Object.assign(d, parseAddress(address))
  if (birthday) {
    d.birthday = parseBirthday(birthday)
    if (!d.birthday) d.other = [d.other, `Birthday: ${birthday}`].filter(Boolean).join('\n')
  }
  return d
}

export function loadDetails(): MyDetails {
  let raw: unknown
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return { ...EMPTY_DETAILS }
  }
  if (!raw || typeof raw !== 'object') return { ...EMPTY_DETAILS }
  const r = raw as Record<string, unknown>
  const out = { ...EMPTY_DETAILS }
  for (const key of Object.keys(out) as (keyof MyDetails)[]) out[key] = str(r, key)
  return fromOldShape(r, out)
}

/** Returns false if the browser would not let us save. */
export function saveDetails(d: MyDetails): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(d))
    return true
  } catch {
    return false
  }
}

/** She has saved at least one detail a form box could use. */
export const hasDetails = (d: MyDetails) =>
  (Object.keys(EMPTY_PERSON) as (keyof PersonDetails)[]).some(k => d[k].trim())

/** What the AI helper gets: name and address joined, the birthday as MM/DD/YYYY. Never the SSN, EIN or license. */
export function detailsForAi(d: MyDetails): Record<string, string> {
  const birthday = ISO.test(d.birthday) ? formatDate(d.birthday, '') : d.birthday
  const all = { name: fullName(d), address: fullAddress(d), phone: d.phone, email: d.email, birthday, other: d.other }
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(all)) if (v.trim()) out[k] = v.trim()
  return out
}

/** "123-45-6789" → "•••-••-6789": only the last four letters or digits show. */
export function maskNumber(s: string): string {
  let keep = 4
  return [...s].reverse().map(c => (/[a-z0-9]/i.test(c) && keep-- <= 0 ? '•' : c)).reverse().join('')
}
