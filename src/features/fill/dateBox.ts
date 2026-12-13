import { readLabel } from '../../shared/detailKinds'
import type { FieldValues, FormField } from '../../shared/types'

/** A text box that asks for today's date ("Date", "Date signed"). */
const isDateBox = (field: FormField) => field.type === 'text' && readLabel(field.label).kind === 'today'

const PART = /^(.*) \(part (\d+)\)$/

/** One "Use today" offer: the box it sits under, and the values today's date puts in. */
export interface DateOffer {
  field: FormField
  fill: (date: string) => FieldValues
}

/** The other parts of a date written in parts ("Date (part 1)", "(part 2)"…), in order. */
function partsOf(field: FormField, fields: FormField[]): FormField[] {
  const base = PART.exec(field.label)?.[1]
  if (!base) return [field]
  const part = (f: FormField) => Number(PART.exec(f.label)?.[2] ?? 0)
  return fields.filter(f => PART.exec(f.label)?.[1] === base).sort((a, b) => part(a) - part(b))
}

/**
 * The date boxes on a page still empty, each offered once. A date in three parts
 * (month / day / year) is one offer under its first part that fills every part.
 */
export function dateOffers(fields: FormField[], isEmpty: (f: FormField) => boolean): DateOffer[] {
  return fields.filter(isDateBox).flatMap(field => {
    const n = PART.exec(field.label)?.[2]
    if (n && n !== '1') return []
    const parts = partsOf(field, fields)
    if (!parts.every(isEmpty)) return []
    const fill = (date: string): FieldValues => {
      const bits = date.split('/')
      if (parts.length !== bits.length) return { [field.name]: date }
      return Object.fromEntries(parts.map((p, i) => [p.name, bits[i]]))
    }
    return [{ field, fill }]
  })
}
