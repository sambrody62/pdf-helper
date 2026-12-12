import { describe, it, expect } from 'vitest'
import { matchDetails, type MatchField } from './matchDetails'
import { EMPTY_PERSON, type PersonDetails } from './personDetails'
import { W9, W9_FIELDS } from './w9Fields.testUtils'

const me: PersonDetails = {
  ...EMPTY_PERSON, firstName: 'Talia', middleName: 'M.', lastName: 'Brennan', street: '742 Wren Hollow Road',
  city: 'Asheville', state: 'NC', zip: '28803',
}
const fill = (person: PersonDetails, fields: MatchField[] = W9_FIELDS) =>
  Object.fromEntries(matchDetails(fields, person).proposals.map(p => [p.name, p.value]))

describe('matchDetails on the real W-9', () => {
  it('reads "Name of entity/individual" as her name', () => {
    expect(fill(me)[W9.name]).toBe('Talia M. Brennan')
  })

  it('puts her SSN into the three SSN boxes, 3-2-4 digits', () => {
    const out = fill({ ...me, ssn: '123-45-6789' })
    expect(W9.ssn.map(n => out[n])).toEqual(['123', '45', '6789'])
    expect(W9.ein.map(n => out[n])).toEqual([undefined, undefined])
  })

  it('puts her EIN into the two EIN boxes, 2-7 digits, however she typed it', () => {
    const out = fill({ ...me, ein: '123456789' })
    expect(W9.ein.map(n => out[n])).toEqual(['12', '3456789'])
    expect(W9.ssn.map(n => out[n])).toEqual([undefined, undefined, undefined])
  })

  it('leaves both out when she saved both: the form wants only one and she picks', () => {
    const out = fill({ ...me, ssn: '123-45-6789', ein: '12-3456789' })
    expect([...W9.ssn, ...W9.ein].map(n => out[n]).filter(Boolean)).toEqual([])
    expect(out[W9.name]).toBe('Talia M. Brennan')
  })

  it('never ticks a choice box', () => {
    expect(fill({ ...me, ssn: '123-45-6789' })[W9.individual]).toBeUndefined()
  })
})

describe('matchDetails EIN boxes', () => {
  const box = (name: string, label: string): MatchField => ({ name, type: 'text', page: 1, label })
  it('fills one "Employer identification number" box with her EIN, never treating it as an employer', () => {
    const out = fill({ ...me, ein: '123456789' }, [box('n', 'Full name'), box('e', 'Employer identification number (EIN)')])
    expect(out).toEqual({ n: 'Talia M. Brennan', e: '12-3456789' })
  })
})
