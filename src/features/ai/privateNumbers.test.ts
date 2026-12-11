import { describe, it, expect } from 'vitest'
import { EMPTY_DETAILS } from './details'
import { LICENSE, SSN, SSN_ON_FILE, detailsForService, hideNumbers, putBackPrivate } from './privateNumbers'

const me = { ...EMPTY_DETAILS, firstName: 'Jane', lastName: 'Doe', ssn: '123-45-6789', licenseNumber: 'D123', licenseState: 'NJ' }

describe('detailsForService', () => {
  it('sends placeholders, never the real private numbers', () => {
    const out = detailsForService(me)
    expect(out).toMatchObject({ name: 'Jane Doe', ssn: SSN, "driver's license": LICENSE, "driver's license state": 'NJ' })
    expect(JSON.stringify(out)).not.toContain('6789')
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
  })
})

describe('hideNumbers', () => {
  const her = { ...me, licenseNumber: 'S123-4567-8901' }
  it('swaps her own numbers, in any spacing, for the placeholders that get put back', () => {
    expect(hideNumbers('SSN 123 45 6789 or 123.45.6789 or 123456789', her)).toBe(`SSN ${SSN} or ${SSN} or ${SSN}`)
    expect(hideNumbers('License: s12345678901.', her)).toBe(`License: ${LICENSE}.`)
  })

  it('hides anyone else\'s SSN without putting hers in its place', () => {
    expect(hideNumbers('Child SSN: 987-65-4321', her)).toBe(`Child SSN: ${SSN_ON_FILE}`)
  })

  it('leaves phone numbers, dates, case numbers and longer numbers alone', () => {
    const text = 'Call 609-555-1234 on 03/04/2015, case 2025FA001234, account 1234567890'
    expect(hideNumbers(text, her)).toBe(text)
  })

  it('does nothing special when she saved no numbers', () => {
    expect(hideNumbers('Name: Jane', { ...EMPTY_DETAILS })).toBe('Name: Jane')
  })
})
