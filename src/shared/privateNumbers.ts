import { readLabel } from './detailKinds'
import { splitDigits, type TaxIdKind } from './privateDigits'
import type { FieldValues } from './types'
import { detailsForAi, type MyDetails } from './myDetails'

/** What the AI sees in place of her private numbers. The real ones never leave this device. */
export const SSN = '[SSN]'
export const LICENSE = "[Driver's license]"
export const EIN = '[EIN]'
/** Someone's SSN that is not hers: hidden, and never swapped for hers. */
export const SSN_ON_FILE = '[SSN on file]'

// 123-45-6789 or 123 45 6789, not part of a longer number. Phone numbers (3-3-4) and dates don't match.
const ANY_SSN = /(?<![\d-])\d{3}[- ]\d{2}[- ]\d{4}(?![\d-])/g
// 123456789 with no dashes: could be an SSN or an EIN, so it is hidden too.
const BARE_NINE = /(?<![\d-])\d{9}(?![\d-])/g
// 12-3456789, the way an EIN is written.
const ANY_EIN = /(?<![\d-])\d{2}-\d{7}(?![\d-])/g

/** Between two of her characters: nothing, or a short run of spaces, dots and dashes (boxed forms print "3 - 4"). */
const GAP = '[\\s.\\-\u2013\u2014]{0,3}'

/** Her saved number as a pattern that matches it with or without dashes, dots or spaces. */
function looseNumber(saved: string, minLength: number): RegExp | null {
  const chars = saved.replace(/[^a-z0-9]/gi, '')
  if (chars.length < minLength) return null
  return new RegExp(`(?<![a-z0-9])${chars.split('').join(GAP)}(?![a-z0-9])`, 'gi')
}

/** Her numbers on a saved paper: hidden for good, never put back. */
export const EIN_ON_FILE = '[EIN on file]'
export const LICENSE_ON_FILE = "[Driver's license on file]"

/** What her SSN, EIN and license become. */
type Marks = [ssn: string, ein: string, license: string]

/** Her own SSN, EIN and license become the marks; any other SSN is hidden. */
function hideHers(text: string, d: MyDetails, [ssnMark, einMark, licenseMark]: Marks): string {
  let out = text
  const ssn = d.ssn.replace(/\D/g, '').length === 9 ? looseNumber(d.ssn, 9) : null
  if (ssn) out = out.replace(ssn, ssnMark)
  const ein = d.ein.replace(/\D/g, '').length === 9 ? looseNumber(d.ein, 9) : null
  if (ein) out = out.replace(ein, einMark)
  const license = looseNumber(d.licenseNumber, 4)
  if (license) out = out.replace(license, licenseMark)
  return out.replace(ANY_SSN, SSN_ON_FILE).replace(BARE_NINE, SSN_ON_FILE).replace(ANY_EIN, EIN_ON_FILE)
}

/** Text for the AI: her own SSN, EIN and license become the placeholders put back later; any other SSN is hidden. */
export const hideNumbers = (text: string, d: MyDetails) => hideHers(text, d, [SSN, EIN, LICENSE])

/**
 * A paper's words, before they go to the AI or are kept: her numbers (any format) and any other SSN become
 * "... on file". Placeholders already in the words are turned too, so they can never be swapped for her number.
 */
export function hideOnPaper(text: string, d: MyDetails): string {
  const onFile: Marks = [SSN_ON_FILE, EIN_ON_FILE, LICENSE_ON_FILE]
  let out = text
  ;[SSN, EIN, LICENSE].forEach((mark, i) => { out = out.split(mark).join(onFile[i]) })
  return hideHers(out, d, onFile)
}

/** Her details for the AI service, with placeholders standing in for her private numbers. */
export function detailsForService(d: MyDetails): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(detailsForAi(d))) out[k] = hideNumbers(v, d)
  if (d.ssn.trim()) out.ssn = SSN
  if (d.ein.trim()) out.ein = EIN
  if (d.licenseNumber.trim()) out["driver's license"] = LICENSE
  if (d.licenseState.trim()) out["driver's license state"] = d.licenseState.trim()
  return out
}

/** The page words of a box that can print her numbers. */
interface WordyField { label?: string; section?: string; row?: string; options?: { label: string }[] }

/** Boxes for the AI: page words next to a box (label, section, row, option names) can print her numbers too. */
export function hideInFields<F extends WordyField>(fields: F[], d: MyDetails): F[] {
  const hide = (t: string) => hideNumbers(t, d)
  return fields.map(f => ({
    ...f,
    ...(f.label !== undefined && { label: hide(f.label) }),
    ...(f.section !== undefined && { section: hide(f.section) }),
    ...(f.row !== undefined && { row: hide(f.row) }),
    ...(f.options && { options: f.options.map(o => ({ ...o, label: hide(o.label) })) }),
  }))
}

/** A box the AI sees: its label says "(part N)" when one number is split over several boxes. */
export interface LabelledBox { name: string; label?: string; page?: number }

/** Each part box: its place (1-based) and how many parts its number has. Parts out of order are left out. */
function partsOf(boxes: LabelledBox[]): Map<string, { part: number; count: number }> {
  const groups = new Map<string, { name: string; part: number }[]>()
  for (const b of boxes) {
    const read = readLabel(b.label ?? '')
    if (!read.part) continue
    const key = `${b.page ?? ''}|${read.base}`
    groups.set(key, [...(groups.get(key) ?? []), { name: b.name, part: read.part }])
  }
  const out = new Map<string, { part: number; count: number }>()
  for (const g of groups.values()) {
    const sorted = [...g].sort((a, b) => a.part - b.part)
    if (sorted.every((x, i) => x.part === i + 1)) for (const x of sorted) out.set(x.name, { part: x.part, count: sorted.length })
  }
  return out
}

const TAX_IDS: [string, TaxIdKind][] = [[SSN, 'ssn'], [EIN, 'ein']]

/** A part box holding only an SSN or EIN placeholder: its digits, '' when they don't fit, or null for any other box. */
function partDigits(text: string, place: { part: number; count: number } | undefined, d: MyDetails): string | null {
  const kind = TAX_IDS.find(([mark]) => mark === text.trim())?.[1]
  if (!place || !kind) return null
  return splitDigits(kind, d[kind], place.count)?.[place.part - 1] ?? ''
}

/**
 * Put her real numbers back where the AI wrote a placeholder. A box needing a number she hasn't saved is dropped.
 * A number split over part boxes (SSN 3-2-4, EIN 2-7) gets the right digits in each part.
 */
export function putBackPrivate(values: FieldValues, d: MyDetails, boxes: LabelledBox[] = []): FieldValues {
  const real: [string, string][] = [[SSN, d.ssn.trim()], [EIN, d.ein.trim()], [LICENSE, d.licenseNumber.trim()]]
  const parts = partsOf(boxes)
  const out: FieldValues = {}
  for (const [name, v] of Object.entries(values)) {
    if (typeof v !== 'string') { out[name] = v; continue }
    const digits = partDigits(v, parts.get(name), d)
    if (digits !== null) { if (digits) out[name] = digits; continue }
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
