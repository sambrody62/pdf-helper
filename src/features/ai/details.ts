/** Her saved info that the AI uses to fill forms. Kept on this device only. */
export interface MyDetails {
  name: string
  address: string
  phone: string
  email: string
  birthday: string
  other: string
}

export const EMPTY_DETAILS: MyDetails = { name: '', address: '', phone: '', email: '', birthday: '', other: '' }

const KEY = 'pdf-helper.my-details'

export function loadDetails(): MyDetails {
  let raw: unknown
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return { ...EMPTY_DETAILS }
  }
  const out = { ...EMPTY_DETAILS }
  if (!raw || typeof raw !== 'object') return out
  for (const key of Object.keys(out) as (keyof MyDetails)[]) {
    const v = (raw as Record<string, unknown>)[key]
    if (typeof v === 'string') out[key] = v
  }
  return out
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

export function detailsForAi(d: MyDetails): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(d)) if (v.trim()) out[k] = v.trim()
  return out
}
