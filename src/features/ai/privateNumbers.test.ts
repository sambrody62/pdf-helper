import { describe, it, expect } from 'vitest'
import { EMPTY_DETAILS } from './details'
import { LICENSE, SSN, detailsForService, putBackPrivate } from './privateNumbers'

const me = { ...EMPTY_DETAILS, firstName: 'Jane', lastName: 'Doe', ssn: '123-45-6789', licenseNumber: 'D123', licenseState: 'NJ' }

describe('detailsForService', () => {
  it('sends placeholders, never the real private numbers', () => {
    const out = detailsForService(me)
    expect(out).toMatchObject({ name: 'Jane Doe', ssn: SSN, "driver's license": LICENSE, "driver's license state": 'NJ' })
    expect(JSON.stringify(out)).not.toContain('6789')
    expect(JSON.stringify(out)).not.toContain('D123')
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
