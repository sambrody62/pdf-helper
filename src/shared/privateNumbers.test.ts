import { describe, it, expect } from 'vitest'
import { EMPTY_DETAILS } from './myDetails'
import { W9, W9_FIELDS } from './w9Fields.testUtils'
import {
  EIN, EIN_ON_FILE, LICENSE, LICENSE_ON_FILE, SSN, SSN_ON_FILE, detailsForService, hideNumbers, hideOnPaper, putBackPrivate,
} from './privateNumbers'

const me = { ...EMPTY_DETAILS, firstName: 'Jane', lastName: 'Doe', ssn: '123-45-6789', ein: '45-1112223', licenseNumber: 'D123', licenseState: 'NJ' }

describe('detailsForService', () => {
  it('sends placeholders, never the real private numbers', () => {
    const out = detailsForService(me)
    expect(out).toMatchObject({ name: 'Jane Doe', ssn: SSN, ein: EIN, "driver's license": LICENSE, "driver's license state": 'NJ' })
    expect(EIN).toBe('[EIN]')
    expect(JSON.stringify(out)).not.toContain('6789')
    expect(JSON.stringify(out)).not.toContain('2223')
    expect(JSON.stringify(out)).not.toContain('D123')
  })

  it('hides private numbers she typed into Other things to know', () => {
    const out = detailsForService({ ...me, other: 'My SSN is 123456789, license D 123, son 987-65-4321' })
    expect(out.other).toBe(`My SSN is ${SSN}, license ${LICENSE}, son ${SSN_ON_FILE}`)
  })

  it('leaves out placeholders she has no number for', () => {
    const out = detailsForService({ ...EMPTY_DETAILS, firstName: 'Jane' })
    expect(out).toEqual({ name: 'Jane' })
  })
})

describe('putBackPrivate', () => {
  it('swaps placeholders back to her real numbers on this device', () => {
    expect(putBackPrivate({ a: SSN, b: `License ${LICENSE}`, c: true, d: 'Jane' }, me))
      .toEqual({ a: '123-45-6789', b: 'License D123', c: true, d: 'Jane' })
  })

  it('drops a box whose number she has not saved', () => {
    expect(putBackPrivate({ a: SSN, b: 'x' }, { ...me, ssn: '' })).toEqual({ b: 'x' })
    expect(putBackPrivate({ a: EIN, b: 'x' }, { ...me, ein: '' })).toEqual({ b: 'x' })
  })

  it('swaps her EIN back in a whole box', () => {
    expect(putBackPrivate({ a: EIN }, me)).toEqual({ a: '45-1112223' })
  })
})

describe('putBackPrivate on boxes split into parts (the real W-9)', () => {
  const values = (names: string[], mark: string) => Object.fromEntries(names.map(n => [n, mark]))

  it('puts 3, 2 and 4 digits of her SSN in the three SSN parts', () => {
    const out = putBackPrivate(values(W9.ssn, SSN), me, W9_FIELDS)
    expect(W9.ssn.map(n => out[n])).toEqual(['123', '45', '6789'])
  })

  it('puts 2 and 7 digits of her EIN in the two EIN parts, however she typed it', () => {
    const out = putBackPrivate(values(W9.ein, EIN), { ...me, ein: '123456789' }, W9_FIELDS)
    expect(W9.ein.map(n => out[n])).toEqual(['12', '3456789'])
  })

  it('drops the parts when her saved number does not fit them', () => {
    const out = putBackPrivate({ ...values(W9.ein, EIN), [W9.name]: 'Jane' }, { ...me, ein: '1234' }, W9_FIELDS)
    expect(out).toEqual({ [W9.name]: 'Jane' })
  })

  it('keeps the whole number when the box is not split', () => {
    expect(putBackPrivate({ [W9.name]: SSN }, me, W9_FIELDS)).toEqual({ [W9.name]: '123-45-6789' })
  })
})

describe('hideNumbers', () => {
  const her = { ...me, licenseNumber: 'S123-4567-8901' }
  it('swaps her own numbers, in any spacing, for the placeholders that get put back', () => {
    expect(hideNumbers('SSN 123 45 6789 or 123.45.6789 or 123456789', her)).toBe(`SSN ${SSN} or ${SSN} or ${SSN}`)
    expect(hideNumbers('License: s12345678901.', her)).toBe(`License: ${LICENSE}.`)
  })

  it('swaps her EIN, with or without the dash, for its placeholder', () => {
    expect(hideNumbers('EIN 45-1112223 or 451112223 or 45 1112223', her)).toBe(`EIN ${EIN} or ${EIN} or ${EIN}`)
  })

  it('hides anyone else\'s SSN without putting hers in its place', () => {
    expect(hideNumbers('Child SSN: 987-65-4321', her)).toBe(`Child SSN: ${SSN_ON_FILE}`)
  })

  it('hides an SSN typed with no dashes and an EIN she never saved, without putting hers in their place', () => {
    expect(hideNumbers('my SSN is 987654321, his EIN 98-7654320.', her)).toBe(`my SSN is ${SSN_ON_FILE}, his EIN ${EIN_ON_FILE}.`)
    expect(hideNumbers('SSN:987654321', { ...EMPTY_DETAILS })).toBe(`SSN:${SSN_ON_FILE}`)
  })

  it('leaves phone numbers, dates, case numbers and longer numbers alone', () => {
    const text = 'Call 609-555-1234 on 03/04/2015, case 2025FA001234, account 1234567890'
    expect(hideNumbers(text, her)).toBe(text)
  })

  it('does nothing special when she saved no numbers', () => {
    expect(hideNumbers('Name: Jane', { ...EMPTY_DETAILS })).toBe('Name: Jane')
  })
})

describe('hideOnPaper', () => {
  const her = { ...EMPTY_DETAILS, ssn: '123-45-6789', ein: '98-7654321', licenseNumber: 'D1234567' }

  it('hides her SSN, EIN and license in any format, and anyone else\'s dashed SSN', () => {
    const text = 'SSN 123456789 / 123 45 6789. EIN 98-7654321 or 987654321. DL D-123-4567. Son 555-12-3456.'
    expect(hideOnPaper(text, her)).toBe(
      `SSN ${SSN_ON_FILE} / ${SSN_ON_FILE}. EIN ${EIN_ON_FILE} or ${EIN_ON_FILE}. DL ${LICENSE_ON_FILE}. Son ${SSN_ON_FILE}.`)
  })

  it('never leaves a placeholder that would be swapped for her real number', () => {
    const out = hideOnPaper(`${SSN} ${EIN} ${LICENSE}`, her)
    expect(out).toBe(`${SSN_ON_FILE} ${EIN_ON_FILE} ${LICENSE_ON_FILE}`)
    expect(putBackPrivate({ a: out }, her)).toEqual({ a: out })
  })

  it('hides her numbers printed in boxes, with wide gaps or long dashes', () => {
    const text = 'SSN 1 2 3 - 4 5 - 6 7 8 9 | 123  45  6789 | 123 – 45 – 6789. EIN 9 8 - 7 6 5 4 3 2 1 or 98—7654321. DL D 123 4567.'
    expect(hideOnPaper(text, her)).toBe(
      `SSN ${SSN_ON_FILE} | ${SSN_ON_FILE} | ${SSN_ON_FILE}. EIN ${EIN_ON_FILE} or ${EIN_ON_FILE}. DL ${LICENSE_ON_FILE}.`)
    expect(hideNumbers('My SSN: 1 2 3 - 4 5 - 6 7 8 9', her)).toBe(`My SSN: ${SSN}`)
  })

  it('leaves case numbers and phone numbers alone', () => {
    const text = 'Case number: 2025FA001234. Call 555-123-4567.'
    expect(hideOnPaper(text, her)).toBe(text)
  })
})
