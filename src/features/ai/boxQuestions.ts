import type { SignLine } from '../../shared/blankLines'
import { hasValue } from '../../shared/docReducer'
import { matchDetails } from '../../shared/matchDetails'
import type { MyDetails } from '../../shared/myDetails'
import { EMPTY_PERSON } from '../../shared/personDetails'
import { taxIdText, type TaxIdKind } from '../../shared/privateDigits'
import { herDates, isSigned, onPages, signBoxes } from '../../shared/signDateBoxes'
import type { Box, FieldValues, FormField, OpenDoc } from '../../shared/types'

/**
 * A question that comes from a box on the paper, not from the AI: today's date, a signature,
 * or a private number (asked only here on the device; it is never sent anywhere).
 */
export type BoxItem =
  | { kind: 'date'; name: string; label: string; fill: (date: string) => FieldValues }
  | { kind: 'sign'; name: string; label: string }
  /** `kinds` has both when the form takes an SSN or an EIN: she picks first. `groups` are each number's boxes. */
  | { kind: 'secret'; name: string; kinds: TaxIdKind[]; groups: Partial<Record<TaxIdKind, string[]>> }

export interface BoxInputs {
  fields: FormField[]
  lines: SignLine[]
  doc: OpenDoc
  /** Values the PDF came with. */
  saved: FieldValues
  details: MyDetails
  /** Boxes not to ask about now (she left them for later, or moved on). */
  skip: ReadonlySet<string>
}

const SAMPLE = '123456789'

/** The 9 digits in the number's own boxes, split the way Fill writes it. */
export function taxIdValues(fields: FormField[], kind: TaxIdKind, number: string): FieldValues {
  // Boxes Fill fills with no details at all (today's date) are not the number's.
  const always = new Set(matchDetails(fields, EMPTY_PERSON).proposals.map(p => p.name))
  const person = { ...EMPTY_PERSON, [kind]: taxIdText(kind, number) }
  return Object.fromEntries(matchDetails(fields, person).proposals.filter(p => !always.has(p.name)).map(p => [p.name, p.value]))
}

/** Each number's boxes that are hers, found the way Fill would fill them. */
function groupsOf(fields: FormField[]): Partial<Record<TaxIdKind, string[]>> {
  const out: Partial<Record<TaxIdKind, string[]>> = {}
  for (const kind of ['ssn', 'ein'] as const) {
    const names = Object.keys(taxIdValues(fields, kind, SAMPLE))
    if (names.length) out[kind] = names
  }
  return out
}

/** The private-number question: which number (when the form takes either), or the number You doesn't have. */
function secretItem(i: BoxInputs, open: (name: string) => boolean): BoxItem[] {
  const groups = groupsOf(i.fields)
  const kinds = (Object.keys(groups) as TaxIdKind[])
  if (!kinds.length || kinds.some(k => !groups[k]!.every(open))) return []
  const first = groups[kinds[0]]![0]
  if (kinds.some(k => groups[k]!.some(n => i.skip.has(n)))) return []
  if (kinds.length === 1 && i.details[kinds[0]].trim()) return []
  return [{ kind: 'secret', name: first, kinds, groups }]
}

const byPlace = (a: { source: number; box: Box }, b: { source: number; box: Box }) =>
  a.source - b.source || a.box.y - b.box.y || a.box.x - b.box.x

/** Questions from the paper's boxes: the private number first, then signatures and dates in the paper's order. */
export function boxItems(i: BoxInputs): BoxItem[] {
  const { doc, saved, skip } = i
  const open = (name: string) => !hasValue(doc.fields[name]) && !hasValue(saved[name]) && !doc.status[name]
  const signs = signBoxes(i.fields, i.lines)
    .filter(s => onPages(doc)(s) && open(s.name) && !skip.has(s.name) && !isSigned(s, doc))
    .map(s => ({ at: s, item: { kind: 'sign' as const, name: s.name, label: s.label } }))
  const dates = herDates(i.fields, i.lines, f => open(f.name))
    .filter(d => onPages(doc)(d.field) && !skip.has(d.field.name))
    .map(d => ({ at: d.field, item: { kind: 'date' as const, name: d.field.name, label: d.field.label, fill: d.fill } }))
  return [...secretItem(i, open), ...[...signs, ...dates].sort((a, b) => byPlace(a.at, b.at)).map(x => x.item)]
}

/** The question about `name`; a box of one number's boxes gives that number's question, pointed at its first box. */
export function itemFor(items: BoxItem[], name: string): BoxItem | null {
  for (const item of items) {
    if (item.name === name && item.kind !== 'secret') return item
    if (item.kind !== 'secret') continue
    const kind = item.kinds.find(k => item.groups[k]!.includes(name))
    if (kind) return item.kinds.length === 1 ? item : { ...item, name: item.groups[kind]![0], kinds: [kind] }
  }
  return null
}

/**
 * A line's caption as plain words: "(SIGNATURE OF DECLARANT)" → "Signature of declarant"; what comes after it on
 * the line ("Employee’s Signature: Date: / / ") or a note in brackets after it is left off.
 */
export function plainLabel(label: string): string {
  const bare = label.trim().replace(/^\((.*)\)$/, '$1').replace(/^…/, '').split(/[:(]|\bdate\b/i)[0].trim()
  return bare.charAt(0).toUpperCase() + (bare === bare.toUpperCase() ? bare.slice(1).toLowerCase() : bare.slice(1))
}
