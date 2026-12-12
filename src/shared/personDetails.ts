import { stateCode, US_STATES } from './usStates'

/**
 * The person's own facts, split into the parts forms ask for.
 * `birthday` is YYYY-MM-DD. `ssn`, `ein` and the driver's license stay on this device.
 */
export interface PersonDetails {
  firstName: string
  middleName: string
  lastName: string
  street: string
  apt: string
  city: string
  /** Two-letter code, e.g. "CA". */
  state: string
  zip: string
  phone: string
  email: string
  birthday: string
  ssn: string
  /** EIN (business tax ID). */
  ein: string
  licenseNumber: string
  licenseState: string
}

export const EMPTY_PERSON: PersonDetails = {
  firstName: '', middleName: '', lastName: '', street: '', apt: '', city: '', state: '', zip: '',
  phone: '', email: '', birthday: '', ssn: '', ein: '', licenseNumber: '', licenseState: '',
}

const SUFFIX = /^(jr|sr|ii|iii|iv|v)\.?$/i

/** "Jamie Lee Sampleton" → first, middle, last. A suffix like "Jr." stays with the last name. */
export function splitName(name: string): Pick<PersonDetails, 'firstName' | 'middleName' | 'lastName'> {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length > 2 && SUFFIX.test(words[words.length - 1])) {
    const suffix = words.pop()!
    words[words.length - 1] += ` ${suffix}`
  }
  if (words.length < 2) return { firstName: words[0] ?? '', middleName: '', lastName: '' }
  return { firstName: words[0], middleName: words.slice(1, -1).join(' '), lastName: words[words.length - 1] }
}

type AddressParts = Pick<PersonDetails, 'street' | 'apt' | 'city' | 'state' | 'zip'>
const STATE_WORDS = [...Object.keys(US_STATES), ...Object.values(US_STATES)].join('|').replace(/\./g, '\\.')
const TAIL = new RegExp(`^(.*),\\s*([^,]+?),?\\s+(${STATE_WORDS})\\.?,?\\s+(\\d{5}(?:-\\d{4})?)$`, 'i')
const APT = /^(apt|apartment|unit|suite|ste|#|room|rm|fl|floor|bldg|building)\b/i

/** "12 Elm St, Apt 3, Trenton, NJ 08608" → parts. An address it can't read is kept whole as the street. */
export function parseAddress(address: string): AddressParts {
  const s = address.trim().replace(/\s+/g, ' ')
  const m = TAIL.exec(s)
  if (!m) return { street: s, apt: '', city: '', state: '', zip: '' }
  const lines = m[1].split(',').map(x => x.trim()).filter(Boolean)
  const apt = lines.length > 1 && APT.test(lines[lines.length - 1]) ? lines.pop()! : ''
  return { street: lines.join(', '), apt, city: m[2].trim(), state: stateCode(m[3]), zip: m[4] }
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function isoDate(y: number, m: number, d: number): string {
  const date = new Date(Date.UTC(y, m - 1, d))
  if (y < 1000 || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return ''
  return date.toISOString().slice(0, 10)
}

/** A birthday written as MM/DD/YYYY, YYYY-MM-DD, "March 3, 1985" or "3 March 1985" → YYYY-MM-DD, else "". */
export function parseBirthday(raw: string): string {
  const s = raw.trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/[.,]/g, ' ').replace(/\s+/g, ' ')
  const month = (w: string) => MONTHS.indexOf(w.slice(0, 3)) + 1
  let m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s)
  if (m) return isoDate(+m[3], +m[1], +m[2])
  m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
  if (m) return isoDate(+m[1], +m[2], +m[3])
  m = /^([a-z]+) (\d{1,2}) (\d{4})$/.exec(s)
  if (m && month(m[1]) > 0) return isoDate(+m[3], month(m[1]), +m[2])
  m = /^(\d{1,2}) ([a-z]+) (\d{4})$/.exec(s)
  if (m && month(m[2]) > 0) return isoDate(+m[3], month(m[2]), +m[1])
  return ''
}

const join = (parts: string[], sep: string) => parts.map(p => p.trim()).filter(Boolean).join(sep)

export const fullName = (p: PersonDetails) => join([p.firstName, p.middleName, p.lastName], ' ')
export const streetLine = (p: PersonDetails) => join([p.street, p.apt], ', ')
/** "City, ST 12345" with whatever parts she has. */
export const cityStateZip = (p: PersonDetails) => join([p.city, join([p.state, p.zip], ' ')], ', ')
export const fullAddress = (p: PersonDetails) => join([streetLine(p), cityStateZip(p)], ', ')
