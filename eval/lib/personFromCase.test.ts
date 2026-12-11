import { describe, it, expect } from 'vitest'
import { EMPTY_PERSON } from '../../src/shared/personDetails'
import { personFromCase } from './personFromCase'

describe('personFromCase', () => {
  it('maps one-line name and address details to the parts', () => {
    expect(personFromCase({
      full_name: 'Elena Marisol Vargas', address: '4180 Cedar Glen Way, Apt 12B, Sacramento, CA 95823',
      phone: '(916) 555-0187', email: 'e@example.com', date_of_birth: '04/17/1990', role_in_case: 'petitioner',
    })).toEqual({
      ...EMPTY_PERSON, firstName: 'Elena', middleName: 'Marisol', lastName: 'Vargas', street: '4180 Cedar Glen Way',
      apt: 'Apt 12B', city: 'Sacramento', state: 'CA', zip: '95823', phone: '(916) 555-0187', email: 'e@example.com',
      birthday: '1990-04-17',
    })
  })

  it('takes separate city, state and ZIP, and any phone-like key', () => {
    expect(personFromCase({ name: 'Talia M. Brennan', address: '742 Wren Hollow Road', city: 'Asheville', state: 'NC', zip: '28803', 'daytime phone (cell)': '1', birthday: 'March 3, 1985' }))
      .toMatchObject({ street: '742 Wren Hollow Road', city: 'Asheville', state: 'NC', zip: '28803', phone: '1', birthday: '1985-03-03' })
  })
})
