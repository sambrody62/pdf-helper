import { describe, it, expect, beforeEach, vi } from 'vitest'
import { loadDetails, saveDetails, detailsForAi, hasDetails, maskNumber, EMPTY_DETAILS } from './myDetails'

const KEY = 'pdf-helper.my-details'

describe('my details storage', () => {
  beforeEach(() => localStorage.clear())

  it('starts empty', () => {
    expect(loadDetails()).toEqual(EMPTY_DETAILS)
    expect(hasDetails(loadDetails())).toBe(false)
  })

  it('saves and loads back', () => {
    const d = { ...EMPTY_DETAILS, firstName: 'Jane', phone: '555', ssn: '123-45-6789' }
    saveDetails(d)
    expect(loadDetails()).toEqual(d)
    expect(hasDetails(d)).toBe(true)
  })

  it('reads the old one-line name, address and birthday into their parts', () => {
    localStorage.setItem(KEY, JSON.stringify({
      name: 'Jamie Lee Sampleton', address: '418 Willow Bend Rd, Apt 3, Miami, OK 74354',
      phone: '(918) 555-0147', email: 'j@example.com', birthday: 'July 19, 1988', other: 'Single',
    }))
    expect(loadDetails()).toEqual({
      ...EMPTY_DETAILS, firstName: 'Jamie', middleName: 'Lee', lastName: 'Sampleton', street: '418 Willow Bend Rd',
      apt: 'Apt 3', city: 'Miami', state: 'OK', zip: '74354', phone: '(918) 555-0147', email: 'j@example.com',
      birthday: '1988-07-19', other: 'Single',
    })
  })

  it('keeps an old birthday it cannot read in "Other things to know"', () => {
    localStorage.setItem(KEY, JSON.stringify({ birthday: 'spring 1990', other: 'Single' }))
    expect(loadDetails().other).toBe('Single\nBirthday: spring 1990')
  })

  it('ignores broken or odd saved data', () => {
    localStorage.setItem(KEY, '{nope')
    expect(loadDetails()).toEqual(EMPTY_DETAILS)
    localStorage.setItem(KEY, JSON.stringify({ firstName: 5, email: 'a@b.c' }))
    expect(loadDetails()).toEqual({ ...EMPTY_DETAILS, email: 'a@b.c' })
  })

  it('does not crash when storage is blocked', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    expect(loadDetails()).toEqual(EMPTY_DETAILS)
    spy.mockRestore()
  })
})

describe('detailsForAi', () => {
  it('sends joined name and address, never the SSN or license', () => {
    const d = {
      ...EMPTY_DETAILS, firstName: ' Jane ', lastName: 'Doe', street: '1 Elm St', city: 'Trenton', state: 'NJ', zip: '08608',
      birthday: '1985-03-03', ssn: '123456789', licenseNumber: 'D123', licenseState: 'NJ',
    }
    expect(detailsForAi(d)).toEqual({ name: 'Jane Doe', address: '1 Elm St, Trenton, NJ 08608', birthday: '03/03/1985' })
  })
})

describe('maskNumber', () => {
  it('shows only the last four', () => {
    expect(maskNumber('123-45-6789')).toBe('•••-••-6789')
    expect(maskNumber('D1234567')).toBe('••••4567')
    expect(maskNumber('12-3456789')).toBe('••-•••6789')
    expect(maskNumber('')).toBe('')
  })
})
