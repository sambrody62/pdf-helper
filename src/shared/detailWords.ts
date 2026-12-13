// Word lists for matching a form box to her saved details. Lower-case, apostrophes removed.

/** Words that say a box or a part of the form is about someone else. */
const OTHER = [
  'employer', 'employers', 'landlord', 'landlords', 'spouse', 'spouses', 'partner', 'emergency',
  'reference', 'references', 'insurance', 'insurer', 'subscriber', 'preparer', 'preparers', 'attorney',
  'attorneys', 'lawyer', 'agent', 'guardian', 'father', 'mother', 'parent', 'parents', 'child', 'childs',
  'children', 'son', 'daughter', 'dependent', 'dependents', 'beneficiary', 'witness', 'notary', 'physician',
  'doctor', 'judge', 'clerk', 'requester', 'requesters', 'served', 'guarantor', 'kin', 'relative', 'cosigner',
  'coapplicant', 'previous', 'prior', 'former', 'old', 'decedent', 'decedents', 'deceased',
  // A school form's student is usually her child: we can't tell, so it isn't surely hers.
  'student', 'students', 'pupil',
]
/** Also someone else's when they name a single box (but a whole section can carry them). */
const OTHER_IN_LABEL = ['court', 'business', 'company', 'school', 'bank', 'owner', 'manager']
const USE_ONLY = /\b(office|staff|official|court|clerk|agency|department|preparer|internal|administrative)\s+use\b/
const OTHER_PHRASES = /\b(other party|person served|co applicant|co signer|next of kin|proof of service|not a party|person who served)\b/

/** "Employer identification number" is a business's tax ID (EIN), not a box about an employer. */
export const EIN_PHRASE = /\b(employer|federal) (identification|id) (number|no)\b/g

/** "party without attorney", "party or attorney" and "self-represented" mean the box is hers, not a lawyer's. */
export const SELF_PHRASES = /\b(attorney or )?party without (an )?attorney\b|\bparty or attorney\b|\bself represented\b|\bpro se\b/g

const otherSet = new Set(OTHER)
const labelOtherSet = new Set([...OTHER, ...OTHER_IN_LABEL])

/** Lower-case words with apostrophes dropped: "Employer's" → "employers". */
export function plainWords(s: string): string {
  return s.toLowerCase().replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
}

function mentionsOther(text: string, words: Set<string>): boolean {
  const t = plainWords(text).replace(SELF_PHRASES, ' ').replace(EIN_PHRASE, ' ein ')
  return USE_ONLY.test(t) || OTHER_PHRASES.test(t) || t.split(' ').some(w => words.has(w))
}

/** A part of the form she fills only in some cases: she decides, not us. */
const CONDITIONAL = /\bif (applicable|applies|needed|necessary|different)\b|\boptional\b|\bonly if\b/
/** A box she fills only when its answer differs from one she already gave ("Mailing address, if different"). */
const IF_DIFFERENT = /\bif different\b/

/** The section heading says this part of the form is for someone else (employer, office use, spouse…) or only sometimes needed. */
export const isOtherSection = (section?: string) =>
  !!section && (mentionsOther(section, otherSet) || CONDITIONAL.test(plainWords(section)))

/** The box's own words say it is about someone else. */
export const isOtherLabel = (label: string) => mentionsOther(label, labelOtherSet) || IF_DIFFERENT.test(plainWords(label))

const ROLES = new Set([
  'petitioner', 'petitioners', 'respondent', 'respondents', 'plaintiff', 'plaintiffs', 'defendant', 'defendants',
  'claimant', 'appellant', 'appellee', 'movant', 'debtor', 'creditor',
])
const ROLE_FILLER = new Set(['joint', 'party', 'other', 'parent', 'or', 'and', 'a', 'b', 'the', 'name', '1', '2'])

/** A box for one side's name in a case (Petitioner, Respondent…): we can't tell which side she is. */
export function isPartyLabel(label: string): boolean {
  const words = plainWords(label).split(' ').filter(Boolean)
  return words.some(w => ROLES.has(w)) && words.every(w => ROLES.has(w) || ROLE_FILLER.has(w))
}

/** Words that don't change what a box asks for. */
export const FILLER = new Set([
  'of', 'the', 'your', 'my', 'and', 'or', 'a', 'an', 'please', 'print', 'printed', 'type', 'typed', 'write',
  'enter', 'no', 'nr', 'number', 'num', 'if', 'any', 'available', 'applicable', 'current', 'present', 'legal',
  'full', 'complete', 'applicant', 'applicants', 'patient', 'patients', 'client', 'individual', 'member',
  'employee', 'employees', 'resident', 'primary', 'is', 'here', 'code', 'mailing', 'residence', 'residential',
  'permanent', 'day', 'daytime', 'optional', 'self', 'new', 'select', 'choose',
])

/** One spelling for words that mean the same thing. */
export const SYNONYM: Record<string, string> = {
  telephone: 'phone', tel: 'phone', ph: 'phone', cell: 'phone', mobile: 'phone', cellular: 'phone',
  surname: 'last', given: 'first', dob: 'birth', birthdate: 'birth', birthday: 'birth', zipcode: 'zip',
  postal: 'zip', postcode: 'zip', town: 'city', apartment: 'apt', unit: 'apt', suite: 'apt', ste: 'apt',
  todays: 'today', signature: 'signed',
}

/** Phrases folded into one word before reading the words. */
export const PHRASES: [RegExp, string][] = [
  [/\be ?mail\b/g, 'email'],
  [/\bsocial security\b/g, 'ssn'],
  [EIN_PHRASE, 'ein'],
  // W-9 line 1, "Name of entity/individual": the name of whoever fills it in.
  [/\bentity individual\b/g, ' '],
  [/\bdrivers? licen[cs]e\b/g, 'dl'],
  [/\bzip code\b/g, 'zip'],
  [/\bfamily name\b/g, 'last'],
  [/\bmiddle initial\b|\bm i\b/g, 'mi'],
  [/\barea code\b/g, 'areacode'],
  [/\bstate bar (number|no)\b/g, ' '],
  [SELF_PHRASES, ' self '],
  [/\bfrom (the )?drop ?down( list)?\b/g, ' '],
  [/\b(as )?(the )?(\d digit )?month (\d digit )?day (and )?(\d digit )?year\b/g, ' '],
  [/\bu s\b/g, ' '],
]
