import { describe, it, expect } from 'vitest'
import { matchDetails, othersBoxes, type MatchField } from './matchDetails'
import { EMPTY_PERSON, type PersonDetails } from './personDetails'

const me: PersonDetails = {
  ...EMPTY_PERSON, firstName: 'Elena', middleName: 'Marisol', lastName: 'Vargas', street: '4180 Cedar Glen Way',
  apt: 'Apt 12B', city: 'Sacramento', state: 'CA', zip: '95823', phone: '(916) 555-0187',
  email: 'elena@example.com', birthday: '1990-04-17', ssn: '123-45-6789',
}
const today = new Date(2026, 11, 11)
let n = 0
const box = (label: string, more: Partial<MatchField> = {}): MatchField => ({ name: `f${n++}`, type: 'text', page: 1, label, ...more })
const values = (fields: MatchField[], person = me) =>
  Object.fromEntries(matchDetails(fields, person, today).proposals.map(p => [fields.find(f => f.name === p.name)!.label, p.value]))

describe('matchDetails', () => {
  it('fills her own boxes', () => {
    const fields = [box('Full name'), box('Street address'), box('City'), box('State'), box('ZIP code'), box('Phone'), box('Email'), box('Date of birth')]
    expect(values(fields)).toEqual({
      'Full name': 'Elena Marisol Vargas', 'Street address': '4180 Cedar Glen Way, Apt 12B', City: 'Sacramento',
      State: 'CA', 'ZIP code': '95823', Phone: '(916) 555-0187', Email: 'elena@example.com', 'Date of birth': '04/17/1990',
    })
  })

  it('never fills boxes in sections for someone else', () => {
    const fields = [box('Name', { section: 'Employers Only' }), box('Phone', { section: 'In case of emergency notify' }), box('Date', { section: 'For office use only' })]
    expect(values(fields)).toEqual({})
  })

  it('leaves the boxes after "Employer name" or a court name to them', () => {
    const fields = [
      box('Email'), box('Employer Name'), box('Address (Street, City, State, ZIP Code)'), box('Occupation'),
      box('SUPERIOR COURT OF CALIFORNIA, COUNTY OF'), box('STREET ADDRESS'), box('CITY AND ZIP CODE'), box('BRANCH NAME'),
      box('Phone'),
    ]
    expect(values(fields)).toEqual({ Email: 'elena@example.com', Phone: '(916) 555-0187' })
  })

  it('also carries "someone else" across a new heading in the same block', () => {
    const fields = [box('Name', { section: "What is your current Landlord's Name?" }), box('Phone', { section: 'Name Phone' }), box('Address', { section: 'Name Phone' })]
    expect(values(fields)).toEqual({})
  })

  it('starts her own block again at a box that says "your"', () => {
    const fields = [box('Decedent’s name'), box('Social security number'), box('Your name'), box('Your social security number')]
    expect(values(fields)).toEqual({ 'Your name': 'Elena Marisol Vargas', 'Your social security number': '123-45-6789' })
  })

  it('skips a block that asks for two people and says so', () => {
    const fields = [box('Name'), box('Address'), box('Name'), box('Address'), box('Email')]
    expect(matchDetails(fields, me, today)).toEqual({ proposals: [], twoPeople: true })
  })

  it('skips an answer split over two lines but keeps the rest of the block', () => {
    const fields = [box('Name'), box('Address'), box('Address'), box('Email')]
    expect(matchDetails(fields, me, today)).toEqual({
      proposals: [expect.objectContaining({ value: 'Elena Marisol Vargas' }), expect.objectContaining({ value: 'elena@example.com' })],
      twoPeople: false,
    })
  })

  it('drops a whole block when one of its boxes repeats in another block, but keeps the signer block', () => {
    const fields = [
      box('Name'), box('Address'), box('Address'), box('City'), box('Zip'), box('Case No.'),
      box('Print or Type Name'), box('Address'), box('Email Address'),
    ]
    expect(values(fields)).toEqual({ 'Print or Type Name': 'Elena Marisol Vargas', Address: '4180 Cedar Glen Way, Apt 12B, Sacramento, CA 95823', 'Email Address': 'elena@example.com' })
  })

  it('on a two-party form, also drops blocks that repeat on another page', () => {
    const fields = [box('PETITIONER'), box('Street Address'), box('Phone'), box('Case No.'), box('Street Address', { page: 2 }), box('Phone', { page: 2 })]
    expect(values(fields)).toEqual({})
  })

  it('on a two-party form, fills only the filer block before the parties and the signer block', () => {
    const fields = [
      box('NAME'), box('STREET ADDRESS'), box('Case No.'), box('PETITIONER'), box('RESPONDENT'),
      box('Current Mailing Address'), box('Case No.'), box('Email', { page: 2 }), box('Case No.', { page: 2 }),
      box('Print or Type Name', { page: 2 }), box('Telephone Number', { page: 2 }),
    ]
    expect(values(fields)).toEqual({
      NAME: 'Elena Marisol Vargas', 'STREET ADDRESS': '4180 Cedar Glen Way, Apt 12B',
      'Print or Type Name': 'Elena Marisol Vargas', 'Telephone Number': '(916) 555-0187',
    })
  })

  it('two signer blocks on one page are two people', () => {
    const fields = [box('Print or Type Name'), box('Email Address'), box('Case No.'), box('Print or Type Name'), box('Email Address')]
    expect(values(fields)).toEqual({})
  })

  it('skips boxes in a table of people', () => {
    expect(values([box('Name', { row: '12a.' }), box('Age', { row: '12a.' })])).toEqual({})
  })

  it('fills a repeated header on another page', () => {
    const fields = [box('Your name'), box('Your name', { page: 2 })]
    expect(matchDetails(fields, me, today).proposals).toHaveLength(2)
  })

  it('never fills a side in a case, and says so', () => {
    const r = matchDetails([box('PETITIONER'), box('RESPONDENT')], me, today)
    expect(r).toEqual({ proposals: [], twoPeople: true })
  })

  it('uses the home phone box only when there is no other phone box', () => {
    expect(values([box('Home Phone'), box('Mobile Phone')])).toEqual({ 'Mobile Phone': '(916) 555-0187' })
    expect(values([box('Home Phone')])).toEqual({ 'Home Phone': '(916) 555-0187' })
  })

  it('fills split boxes part by part', () => {
    const fields = [box('Your name'), box('Social security number'), box('Social security number (part 2)'), box('Social security number (part 3)')]
    expect(matchDetails(fields, me, today).proposals.map(p => p.value)).toEqual(['Elena Marisol Vargas', '123', '45', '6789'])
  })

  it('fills today in a date box, marked to check', () => {
    const r = matchDetails([box('Date signed')], me, today)
    expect(r.proposals).toEqual([{ name: expect.any(String), value: '12/11/2026', confidence: 'check', kind: 'today' }])
  })

  it('skips blank lines on a page that has real boxes, but fills them on a page with none', () => {
    const fields = [box('Full name'), box('Phone', { name: 'blank:p0:1@1,1,1,1' }), box('Email', { name: 'blank:p1:1@1,1,1,1', page: 2 })]
    expect(values(fields)).toEqual({ 'Full name': 'Elena Marisol Vargas', Email: 'elena@example.com' })
  })

  it('leaves checkboxes, radios and read-only boxes alone', () => {
    const fields = [box('Name', { type: 'checkbox' }), box('Name', { type: 'radio', page: 2 }), box('Name', { readOnly: true, page: 3 })]
    expect(values(fields)).toEqual({})
  })

  it('picks a state from a dropdown', () => {
    expect(values([box('State', { type: 'choice', options: [{ value: '5', label: 'California' }] })])).toEqual({ State: '5' })
  })

  it('proposes nothing when details are empty', () => {
    expect(matchDetails([box('Name'), box('Phone')], EMPTY_PERSON, today).proposals).toEqual([])
  })

  it('othersBoxes: names the boxes it reads as someone else\'s, so AI answers from her details wait there', () => {
    const fields = [
      box('Email', { name: 'mine' }), box('Employer Name', { name: 'boss' }), box('Phone', { name: 'bossPhone' }),
      box('Name', { name: 'kid', row: 'Child 1' }), box('Name', { name: 'help', section: 'In case of emergency notify' }),
    ]
    expect([...othersBoxes(fields)].sort()).toEqual(['boss', 'bossPhone', 'help', 'kid'])
  })

  it('othersBoxes: on a two-sided form, every block but the filer\'s and the signer\'s', () => {
    const fields = [
      box('Name', { name: 'filer' }), box('Petitioner', { name: 'pet' }), box('Respondent', { name: 'resp' }),
      box('Address', { name: 'respAddress' }), box('Print your name', { name: 'sign', page: 2 }),
    ]
    expect([...othersBoxes(fields)].sort()).toEqual(['pet', 'resp', 'respAddress'])
  })
})
