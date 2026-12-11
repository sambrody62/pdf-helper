import { describe, it, expect } from 'vitest'
import { EMPTY_PERSON, type PersonDetails } from './personDetails'
import { formatDate, splitValue, valueFor } from './detailValues'

const p: PersonDetails = {
  ...EMPTY_PERSON, firstName: 'Marcus', middleName: 'James', lastName: 'Whitfield', street: '1590 Cedar Bluff Dr',
  apt: 'Apt 4', city: 'Dayton', state: 'OH', zip: '45419', phone: '937.555.0182', email: 'm@example.com',
  birthday: '1988-04-18', ssn: '123456789', licenseNumber: 'D1234567', licenseState: 'OH',
}
const today = new Date(2026, 11, 11)
const ctx = { hint: '', today, run: new Set<string>() }

describe('valueFor', () => {
  it('writes names in the asked order', () => {
    expect(valueFor('fullName', p, ctx)).toBe('Marcus James Whitfield')
    expect(valueFor('lastFirst', p, ctx)).toBe('Whitfield, Marcus James')
    expect(valueFor('lastFirstInitial', p, ctx)).toBe('Whitfield, Marcus J.')
    expect(valueFor('firstMiddleInitial', p, ctx)).toBe('Marcus J.')
    expect(valueFor('fullNameInitial', p, ctx)).toBe('Marcus J. Whitfield')
    expect(valueFor('fullNameInitial', { ...p, middleName: '' }, ctx)).toBe('Marcus Whitfield')
    expect(valueFor('middleInitial', p, ctx)).toBe('J')
  })

  it('writes the street alone when the form has city boxes, else the whole address', () => {
    expect(valueFor('address', p, { ...ctx, run: new Set(['city']) })).toBe('1590 Cedar Bluff Dr, Apt 4')
    expect(valueFor('address', p, { ...ctx, run: new Set(['cityStateZip']) })).toBe('1590 Cedar Bluff Dr, Apt 4')
    expect(valueFor('address', p, ctx)).toBe('1590 Cedar Bluff Dr, Apt 4, Dayton, OH 45419')
    expect(valueFor('address', p, { ...ctx, run: new Set(['state', 'zip']) })).toBe('1590 Cedar Bluff Dr, Apt 4')
    expect(valueFor('street', p, { ...ctx, run: new Set(['apt']) })).toBe('1590 Cedar Bluff Dr')
    expect(valueFor('cityStateZip', p, ctx)).toBe('Dayton, OH 45419')
    expect(valueFor('stateZip', p, ctx)).toBe('OH 45419')
    expect(valueFor('nameAddress', p, ctx)).toBe('Marcus James Whitfield, 1590 Cedar Bluff Dr, Apt 4, Dayton, OH 45419')
  })

  it('picks a state from a dropdown by code or full name', () => {
    expect(valueFor('state', p, { ...ctx, options: [{ value: '1', label: 'Ohio' }, { value: '2', label: 'Oregon' }] })).toBe('1')
    expect(valueFor('state', p, { ...ctx, options: [{ value: 'OH', label: 'OH' }] })).toBe('OH')
    expect(valueFor('state', p, { ...ctx, options: [{ value: 'x', label: 'Texas' }] })).toBe('')
  })

  it('writes phone, dates, age and numbers', () => {
    expect(valueFor('phone', p, ctx)).toBe('(937) 555-0182')
    expect(valueFor('areaCode', p, ctx)).toBe('937')
    expect(valueFor('birthday', p, ctx)).toBe('04/18/1988')
    expect(valueFor('birthday', p, { ...ctx, hint: 'mm-dd-yyyy' })).toBe('04-18-1988')
    expect(valueFor('age', p, ctx)).toBe('38')
    expect(valueFor('today', p, ctx)).toBe('12/11/2026')
    expect(valueFor('ssn', p, ctx)).toBe('123-45-6789')
    expect(valueFor('license', p, ctx)).toBe('D1234567')
  })

  it('gives empty when she has not saved that detail', () => {
    expect(valueFor('ssn', EMPTY_PERSON, ctx)).toBe('')
    expect(valueFor('age', EMPTY_PERSON, ctx)).toBe('')
    expect(valueFor('fullName', EMPTY_PERSON, ctx)).toBe('')
    expect(valueFor('birthday', { ...p, birthday: 'soon' }, ctx)).toBe('')
  })
})

describe('formatDate', () => {
  it('follows the order the label asks for', () => {
    expect(formatDate('1988-04-08', 'yyyy-mm-dd')).toBe('1988-04-08')
    expect(formatDate('1988-04-08', 'dd/mm/yyyy')).toBe('08/04/1988')
    expect(formatDate('1988-04-08', 'mm/dd/yy')).toBe('04/08/88')
    expect(formatDate('1988-04-08', '')).toBe('04/08/1988')
  })
})

describe('splitValue', () => {
  it('splits SSN, phone and dates into their parts', () => {
    expect(splitValue('ssn', p, 3, ctx)).toEqual(['123', '45', '6789'])
    expect(splitValue('phone', p, 3, ctx)).toEqual(['937', '555', '0182'])
    expect(splitValue('phone', p, 2, ctx)).toEqual(['937', '555-0182'])
    expect(splitValue('birthday', p, 3, ctx)).toEqual(['04', '18', '1988'])
  })

  it('gives up on anything else', () => {
    expect(splitValue('ssn', p, 2, ctx)).toBeNull()
    expect(splitValue('fullName', p, 3, ctx)).toBeNull()
    expect(splitValue('ssn', { ...p, ssn: '12345' }, 3, ctx)).toBeNull()
    expect(splitValue('today', p, 3, ctx)).toBeNull()
  })
})
