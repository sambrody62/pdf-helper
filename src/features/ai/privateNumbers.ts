import type { FieldValues } from '../../shared/types'
import { detailsForAi, type MyDetails } from './details'

/** What the AI sees in place of her private numbers. The real ones never leave this device. */
export const SSN = '[SSN]'
export const LICENSE = "[Driver's license]"

/** Her details for the AI service, with placeholders standing in for her private numbers. */
export function detailsForService(d: MyDetails): Record<string, string> {
  const out = detailsForAi(d)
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
