import { describe, it, expect } from 'vitest'
import { EMPTY_PERSON, fullAddress, fullName, parseAddress, parseBirthday, splitName, streetLine } from './personDetails'

describe('splitName', () => {
  it('splits first, middle and last', () => {
    expect(splitName('Jamie Lee Sampleton')).toEqual({ firstName: 'Jamie', middleName: 'Lee', lastName: 'Sampleton' })
    expect(splitName(' Jane  Doe ')).toEqual({ firstName: 'Jane', middleName: '', lastName: 'Doe' })
    expect(splitName('Cher')).toEqual({ firstName: 'Cher', middleName: '', lastName: '' })
    expect(splitName('')).toEqual({ firstName: '', middleName: '', lastName: '' })
  })

  it('keeps a suffix with the last name', () => {
    expect(splitName('John A. Smith Jr.')).toEqual({ firstName: 'John', middleName: 'A.', lastName: 'Smith Jr.' })
  })
})

describe('parseAddress', () => {
  it('reads street, apartment, city, state and ZIP', () => {
    expect(parseAddress('4180 Cedar Glen Way, Apt 12B, Sacramento, CA 95823')).toEqual({
      street: '4180 Cedar Glen Way', apt: 'Apt 12B', city: 'Sacramento', state: 'CA', zip: '95823',
    })
  })

  it('reads a full state name and no apartment', () => {
    expect(parseAddress('12 Elm St, Trenton, New Jersey 08608-1234')).toEqual({
      street: '12 Elm St', apt: '', city: 'Trenton', state: 'NJ', zip: '08608-1234',
    })
  })

  it('keeps an address it cannot read as the street', () => {
    expect(parseAddress('Flat 2, 10 High Road, London')).toEqual({
      street: 'Flat 2, 10 High Road, London', apt: '', city: '', state: '', zip: '',
    })
  })
})

describe('parseBirthday', () => {
  it('reads common date shapes', () => {
    expect(parseBirthday('March 3, 1985')).toBe('1985-03-03')
    expect(parseBirthday('04/17/1990')).toBe('1990-04-17')
    expect(parseBirthday('1990-04-17')).toBe('1990-04-17')
    expect(parseBirthday('9 April 1988')).toBe('1988-04-09')
  })

  it('gives empty for anything else', () => {
    expect(parseBirthday('spring 1990')).toBe('')
    expect(parseBirthday('02/30/1990')).toBe('')
  })
})

describe('joined parts', () => {
  const p = { ...EMPTY_PERSON, firstName: 'Elena', middleName: 'Marisol', lastName: 'Vargas', street: '4180 Cedar Glen Way', apt: 'Apt 12B', city: 'Sacramento', state: 'CA', zip: '95823' }

  it('joins the name and the address', () => {
    expect(fullName(p)).toBe('Elena Marisol Vargas')
    expect(streetLine(p)).toBe('4180 Cedar Glen Way, Apt 12B')
    expect(fullAddress(p)).toBe('4180 Cedar Glen Way, Apt 12B, Sacramento, CA 95823')
  })

  it('leaves out missing parts', () => {
    expect(fullAddress({ ...p, apt: '', city: '' })).toBe('4180 Cedar Glen Way, CA 95823')
    expect(fullName({ ...p, middleName: '' })).toBe('Elena Vargas')
  })
})
