import type { FieldValues } from '../../shared/types'
import { detailsForAi, type MyDetails } from './details'

/** What the AI sees in place of her private numbers. The real ones never leave this device. */
export const SSN = '[SSN]'
export const LICENSE = "[Driver's license]"
/** Someone's SSN that is not hers: hidden, and never swapped for hers. */
export const SSN_ON_FILE = '[SSN on file]'

// 123-45-6789 or 123 45 6789, not part of a longer number. Phone numbers (3-3-4) and dates don't match.
const ANY_SSN = /(?<![\d-])\d{3}[- ]\d{2}[- ]\d{4}(?![\d-])/g

/** Her saved number as a pattern that matches it with or without dashes, dots or spaces. */
function looseNumber(saved: string, minLength: number): RegExp | null {
  const chars = saved.replace(/[^a-z0-9]/gi, '')
  if (chars.length < minLength) return null
  return new RegExp(`(?<![a-z0-9])${chars.split('').join('[-. ]?')}(?![a-z0-9])`, 'gi')
}

/** Text for the AI: her own SSN and license become the placeholders put back later; any other SSN is hidden. */
export function hideNumbers(text: string, d: MyDetails): string {
  let out = text
  const ssn = d.ssn.replace(/\D/g, '').length === 9 ? looseNumber(d.ssn, 9) : null
  if (ssn) out = out.replace(ssn, SSN)
  const license = looseNumber(d.licenseNumber, 4)
  if (license) out = out.replace(license, LICENSE)
  return out.replace(ANY_SSN, SSN_ON_FILE)
}

/** Her details for the AI service, with placeholders standing in for her private numbers. */
export function detailsForService(d: MyDetails): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(detailsForAi(d))) out[k] = hideNumbers(v, d)
  if (d.ssn.trim()) out.ssn = SSN
  if (d.licenseNumber.trim()) out["driver's license"] = LICENSE
  if (d.licenseState.trim()) out["driver's license state"] = d.licenseState.trim()
  return out
}

/** Put her real numbers back where the AI wrote a placeholder. A box needing a number she hasn't saved is dropped. */
export function putBackPrivate(values: FieldValues, d: MyDetails): FieldValues {
  const real: [string, string][] = [[SSN, d.ssn.trim()], [LICENSE, d.licenseNumber.trim()]]
  const out: FieldValues = {}
  for (const [name, v] of Object.entries(values)) {
    if (typeof v !== 'string') { out[name] = v; continue }
    let text = v
    let missing = false
    for (const [mark, value] of real) {
      if (!text.includes(mark)) continue
      if (!value) missing = true
      text = text.split(mark).join(value)
    }
    if (!missing) out[name] = text
  }
  return out
}
