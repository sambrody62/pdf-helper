import { EMPTY_PERSON, parseAddress, parseBirthday, splitName, type PersonDetails } from '../../src/shared/personDetails'
import { stateCode } from '../../src/shared/usStates'

/** The first detail whose key matches. Keys are free-form in case.json ("full name", "date_of_birth"…). */
function pick(details: Record<string, string>, test: RegExp): string {
  const key = Object.keys(details).find(k => test.test(k.replace(/_/g, ' ').toLowerCase()))
  return key ? details[key] : ''
}

/** Test harness only: a case's saved details in the app's new "My details" shape. */
export function personFromCase(details: Record<string, string>): PersonDetails {
  const address = parseAddress(pick(details, /^(home )?address$/))
  const city = pick(details, /^city$/)
  const state = pick(details, /^state$/)
  const zip = pick(details, /^zip( code)?$/)
  return {
    ...EMPTY_PERSON,
    ...splitName(pick(details, /^(full )?name$/)),
    ...address,
    city: city || address.city,
    state: stateCode(state) || address.state,
    zip: zip || address.zip,
    phone: pick(details, /phone/),
    email: pick(details, /^e-?mail$/),
    birthday: parseBirthday(pick(details, /^(date of birth|birthday|dob)$/)),
  }
}
