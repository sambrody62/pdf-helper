import { describe, it, expect } from 'vitest'
import { matchDetails, type MatchField } from './matchDetails'
import { EMPTY_PERSON, type PersonDetails } from './personDetails'

// Shapes seen on public forms that are not in the eval cases (DMV, library, school, job forms).
const me: PersonDetails = {
  ...EMPTY_PERSON, firstName: 'Elena', middleName: 'Marisol', lastName: 'Vargas', street: '4180 Cedar Glen Way',
  apt: 'Apt 12B', city: 'Sacramento', state: 'CA', zip: '95823', phone: '(916) 555-0187',
  email: 'elena@example.com', birthday: '1990-04-17', ssn: '123-45-6789',
}
const today = new Date(2026, 11, 11)
let n = 0
const box = (label: string, more: Partial<MatchField> = {}): MatchField => ({ name: `f${n++}`, type: 'text', page: 1, label, ...more })
const values = (fields: MatchField[]) =>
  Object.fromEntries(matchDetails(fields, me, today).proposals.map(p => [fields.find(f => f.name === p.name)!.label, p.value]))

describe('matchDetails on held-out form shapes', () => {
  it('leaves a mailing block "if different" empty, even its City/State/ZIP', () => {
    const fields = [
      box('Phone'), box('Mailing address (required if different from your home address)'), box('City'), box('State'), box('ZIP CODE'),
    ]
    expect(values(fields)).toEqual({ Phone: '(916) 555-0187' })
  })

  it('drops a job block that repeats over a page break', () => {
    const job = (page: number) => [box('Company', { page }), box('Hrs./Week', { page }), box('Address', { page }), box('Start Date', { page })]
    const fields = [box('Email'), ...job(3), ...job(3), ...job(4)]
    expect(values(fields)).toEqual({ Email: 'elena@example.com' })
  })

  it('trusts neither the label nor the box name when they disagree', () => {
    const fields = [box('Name', { name: 'First name' }), box('Middle name', { name: 'Middle name' }), box('Last name', { name: 'Last name' })]
    expect(values(fields)).toEqual({ 'Middle name': 'Marisol', 'Last name': 'Vargas' })
  })

  it('writes only the street in an address box when the block has its own State and ZIP boxes', () => {
    expect(values([box('Mailing Address'), box('State'), box('ZIP code')])['Mailing Address']).toBe('4180 Cedar Glen Way, Apt 12B')
    // A box between them with a label we can't read still leaves the State and ZIP boxes on the page.
    expect(values([box('Mailing Address'), box('Street address or PO box'), box('State'), box('ZIP code')])['Mailing Address']).toBe('4180 Cedar Glen Way, Apt 12B')
  })

  it('fills private numbers only beside a name box that is hers', () => {
    const student = [box('Last Name', { section: 'Student Registration' }), box('MI'), box('Place of birth'), box('Social Security # (optional)')]
    expect(values(student)).toEqual({})
    expect(values([box('Your name'), box('Social security number')])).toEqual({ 'Your name': 'Elena Marisol Vargas', 'Social security number': '123-45-6789' })
  })
})
