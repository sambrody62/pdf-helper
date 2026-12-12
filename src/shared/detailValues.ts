import type { DetailKind } from './detailKinds'
import { cityStateZip, fullAddress, fullName, streetLine, type PersonDetails } from './personDetails'
import { einText, splitDigits } from './privateDigits'
import type { FieldChoice } from './types'
import { stateCode, US_STATES } from './usStates'

export interface ValueContext {
  /** Words in the label's brackets, e.g. "mm-dd-yyyy". */
  hint: string
  today: Date
  /** The kinds of the boxes beside this one (same page, one block). */
  run: Set<string>
  options?: FieldChoice[]
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')
const digits = (s: string) => s.replace(/\D/g, '')

/** A YYYY-MM-DD date in the order the hint shows (mm/dd/yyyy, dd-mm-yyyy, yyyy-mm-dd…), else MM/DD/YYYY. */
export function formatDate(iso: string, hint: string): string {
  const [y, m, d] = iso.split('-')
  const order = /(mm|dd|yyyy|yy)([/.-])(mm|dd|yyyy|yy)\2(mm|dd|yyyy|yy)/.exec(hint.toLowerCase())
  if (!order) return `${m}/${d}/${y}`
  const part = { mm: m, dd: d, yyyy: y, yy: y.slice(2) } as Record<string, string>
  return [order[1], order[3], order[4]].map(k => part[k]).join(order[2])
}

const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const validIso = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '')

function ageOn(birthday: string, today: Date): string {
  if (!validIso(birthday)) return ''
  const [y, m, d] = birthday.split('-').map(Number)
  const had = today.getMonth() + 1 > m || (today.getMonth() + 1 === m && today.getDate() >= d)
  const age = today.getFullYear() - y - (had ? 0 : 1)
  return age >= 0 && age < 130 ? String(age) : ''
}

/** Ten digits (a leading US 1 dropped), else empty. */
function phoneDigits(phone: string): string {
  const d = digits(phone)
  return d.length === 11 && d.startsWith('1') ? d.slice(1) : d.length === 10 ? d : ''
}

function phoneText(phone: string): string {
  const d = phoneDigits(phone)
  return d ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : phone.trim()
}

function ssnText(ssn: string): string {
  const d = digits(ssn)
  return d.length === 9 ? `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}` : ''
}

/** A dropdown's choice for a state, by code or full name. */
function stateChoice(code: string, options: FieldChoice[]): string {
  const names = [code, US_STATES[code] ?? ''].map(s => s.toLowerCase())
  const hit = options.find(o => names.includes(o.label.trim().toLowerCase()) || names.includes(o.value.trim().toLowerCase()))
  return hit?.value ?? ''
}

/** Boxes beside an address box that hold the rest of the address, so it holds only the street. */
const CITY_KINDS = ['city', 'cityState', 'cityZip', 'cityStateZip', 'state', 'zip', 'stateZip']

function addressValue(kind: DetailKind, p: PersonDetails, run: Set<string>): string {
  const street = run.has('apt') ? p.street.trim() : streetLine(p)
  if (kind === 'street') return street
  if (kind === 'fullAddress') return fullAddress(p)
  return CITY_KINDS.some(k => run.has(k)) ? street : fullAddress(p)
}

function nameValue(kind: DetailKind, p: PersonDetails): string {
  const initial = p.middleName.trim().charAt(0).toUpperCase()
  switch (kind) {
    case 'fullName': return fullName(p)
    case 'fullNameInitial': return fullName({ ...p, middleName: initial && `${initial}.` })
    case 'lastFirst': return p.lastName.trim() && p.firstName.trim() ? `${p.lastName.trim()}, ${fullName({ ...p, lastName: '' })}` : ''
    case 'lastFirstInitial': return nameValue('lastFirst', { ...p, middleName: initial && `${initial}.` })
    case 'firstName': return p.firstName.trim()
    case 'middleName': return p.middleName.trim()
    case 'middleInitial': return initial
    case 'firstMiddleInitial': return [p.firstName.trim(), initial && `${initial}.`].filter(Boolean).join(' ')
    case 'lastName': return p.lastName.trim()
    default: return fullName(p) && fullAddress(p) ? `${fullName(p)}, ${fullAddress(p)}` : ''
  }
}

const NAME_KINDS = new Set<DetailKind>(['fullName', 'fullNameInitial', 'lastFirst', 'lastFirstInitial', 'firstName', 'middleName', 'middleInitial', 'firstMiddleInitial', 'lastName', 'nameAddress'])

/** The text (or dropdown value) for one box of this kind. Empty when she hasn't saved it. */
export function valueFor(kind: DetailKind, p: PersonDetails, ctx: ValueContext): string {
  if (NAME_KINDS.has(kind)) return nameValue(kind, p)
  const state = stateCode(p.state)
  switch (kind) {
    case 'address': case 'street': case 'fullAddress': return addressValue(kind, p, ctx.run)
    case 'apt': return p.apt.trim()
    case 'city': return p.city.trim()
    case 'state': return ctx.options ? stateChoice(state, ctx.options) : state
    case 'zip': return p.zip.trim()
    case 'cityState': return p.city.trim() && state ? `${p.city.trim()}, ${state}` : ''
    case 'stateZip': return [state, p.zip.trim()].filter(Boolean).join(' ')
    case 'cityZip': case 'cityStateZip': return p.city.trim() ? cityStateZip({ ...p, state }) : ''
    case 'phone': case 'homePhone': return phoneText(p.phone)
    case 'areaCode': return phoneDigits(p.phone).slice(0, 3)
    case 'email': return p.email.trim()
    case 'birthday': return validIso(p.birthday) && formatDate(p.birthday, ctx.hint)
    case 'age': return ageOn(p.birthday, ctx.today)
    case 'ssn': return ssnText(p.ssn)
    case 'ein': return einText(p.ein)
    case 'license': return p.licenseNumber.trim()
    case 'licenseState': { const c = stateCode(p.licenseState); return ctx.options ? stateChoice(c, ctx.options) : c }
    case 'today': return formatDate(isoOf(ctx.today), ctx.hint)
    default: return ''
  }
}

/** Values for a box split into n parts (SSN 3-2-4, EIN 2-7, phone, a date), or null when it can't be split. */
export function splitValue(kind: DetailKind, p: PersonDetails, n: number, ctx: ValueContext): string[] | null {
  const phone = phoneDigits(p.phone)
  if (kind === 'ssn' || kind === 'ein') return splitDigits(kind, p[kind], n)
  if ((kind === 'phone' || kind === 'homePhone') && phone && n === 3) return [phone.slice(0, 3), phone.slice(3, 6), phone.slice(6)]
  if ((kind === 'phone' || kind === 'homePhone') && phone && n === 2) return [phone.slice(0, 3), `${phone.slice(3, 6)}-${phone.slice(6)}`]
  if (kind === 'birthday' && n === 3 && validIso(p.birthday)) return formatDate(p.birthday, ctx.hint || 'mm/dd/yyyy').split(/[/.-]/)
  return null
}
