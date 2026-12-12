import type { MatchField } from './matchDetails'

/** The boxes the app reads from the real IRS Form W-9 (Rev. March 2024), as `npx tsx eval/listFields.ts` prints them. */
export const W9_FIELDS: MatchField[] = [
  { name: 'topmostSubform[0].Page1[0].f1_01[0]', type: 'text', page: 1, label: 'Name of entity/individual.', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].f1_02[0]', type: 'text', page: 1, label: '2 Business name/disregarded entity name, if different from above.', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[0]', type: 'checkbox', page: 1, label: 'Individual/sole proprietor' },
  { name: 'topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[1]', type: 'checkbox', page: 1, label: 'C corporation', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[2]', type: 'checkbox', page: 1, label: 'S corporation', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[3]', type: 'checkbox', page: 1, label: 'Partnership', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[4]', type: 'checkbox', page: 1, label: 'Trust/estate', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[5]', type: 'checkbox', page: 1, label: 'LLC. Enter the tax classification' },
  { name: 'topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].f1_03[0]', type: 'text', page: 1, label: 'LLC. Enter the tax classification', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[6]', type: 'checkbox', page: 1, label: 'Other (see instructions)' },
  { name: 'topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].f1_04[0]', type: 'text', page: 1, label: 'Other (see instructions)', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_2[0]', type: 'checkbox', page: 1, label: '3b If on line 3a you checked “Partnership” or “Trust/estate,” or checked “LLC” and entered “P” as its tax classification, and you are provi…', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].f1_05[0]', type: 'text', page: 1, label: 'Exempt payee code (if any)', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].f1_06[0]', type: 'text', page: 1, label: 'Compliance Act (FATCA) reporting code (if any)', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].Address_ReadOrder[0].f1_07[0]', type: 'text', page: 1, label: '5 Address (number, street, and apt. or suite no.).', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].Address_ReadOrder[0].f1_08[0]', type: 'text', page: 1, label: '6 City, state, and ZIP code', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].f1_09[0]', type: 'text', page: 1, label: 'Requester’s name and address (optional)', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].f1_10[0]', type: 'text', page: 1, label: '7 List account number(s) here (optional)', section: 'Request for Taxpayer Identification Number and Certification' },
  { name: 'topmostSubform[0].Page1[0].f1_11[0]', type: 'text', page: 1, label: 'Social security number (part 1)', section: 'Part I' },
  { name: 'topmostSubform[0].Page1[0].f1_12[0]', type: 'text', page: 1, label: 'Social security number (part 2)', section: 'Part I' },
  { name: 'topmostSubform[0].Page1[0].f1_13[0]', type: 'text', page: 1, label: 'Social security number (part 3)', section: 'Part I' },
  { name: 'topmostSubform[0].Page1[0].f1_14[0]', type: 'text', page: 1, label: 'Employer identification number (part 1)', section: 'Part I' },
  { name: 'topmostSubform[0].Page1[0].f1_15[0]', type: 'text', page: 1, label: 'Employer identification number (part 2)', section: 'Part I' },
]

const box = (part: string) => `topmostSubform[0].Page1[0].${part}[0]`
export const W9 = {
  name: box('f1_01'), individual: 'topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[0]',
  ssn: [box('f1_11'), box('f1_12'), box('f1_13')], ein: [box('f1_14'), box('f1_15')],
}
