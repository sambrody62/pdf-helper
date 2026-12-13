import { formatDate } from '../../shared/detailValues'
import type { MyDetails } from '../../shared/myDetails'
import { US_STATES } from '../../shared/usStates'

/** The details she types herself, in form order. Private numbers live in PrivateNumbers instead. */
export type DetailKey = Exclude<keyof MyDetails, 'ssn' | 'ein' | 'licenseNumber' | 'licenseState'>

export interface DetailField { key: DetailKey; label: string; type: 'text' | 'tel' | 'email' | 'date' | 'state' | 'long' }

export const DETAIL_FIELDS: DetailField[] = [
  { key: 'firstName', label: 'First name', type: 'text' },
  { key: 'middleName', label: 'Middle name', type: 'text' },
  { key: 'lastName', label: 'Last name', type: 'text' },
  { key: 'street', label: 'Street address', type: 'text' },
  { key: 'apt', label: 'Apartment or unit', type: 'text' },
  { key: 'city', label: 'City', type: 'text' },
  { key: 'state', label: 'State', type: 'state' },
  { key: 'zip', label: 'ZIP code', type: 'text' },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'birthday', label: 'Date of birth', type: 'date' },
  { key: 'other', label: 'Other things to know', type: 'long' },
]

/** How a saved detail reads in a row: the state's name, the birthday as MM/DD/YYYY. */
export function shownValue(field: DetailField, value: string): string {
  if (field.type === 'state') return US_STATES[value] ?? value
  if (field.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value, '')
  return value
}
