// Checks for how the service prompt follows typed notes and asks about a one-owner LLC.
// Each check returns the problems it found; an empty list is a pass.
import type { ServiceFillResult } from '../../src/shared/aiServiceAnswer'

const W9 = 'topmostSubform[0].Page1[0].'
/** IRS W-9 line 1: name as shown on the tax return. */
export const LINE1 = `${W9}f1_01[0]`
/** IRS W-9 line 3a: Individual/sole proprietor. */
export const SOLE_BOX = `${W9}Boxes3a-b_ReadOrder[0].c1_1[0]`

/** IRS W-9 line 2: business name. */
export const LINE2 = `${W9}f1_02[0]`
/** IRS W-9 line 3a: LLC. */
export const LLC_BOX = `${W9}Boxes3a-b_ReadOrder[0].c1_1[5]`
/** Part I: the SSN in three parts, the EIN in two. */
export const SSN_PARTS = [`${W9}f1_11[0]`, `${W9}f1_12[0]`, `${W9}f1_13[0]`]
export const EIN_PARTS = [`${W9}f1_14[0]`, `${W9}f1_15[0]`]

const line1 = (r: ServiceFillResult) => String(r.values[LINE1] ?? '')
const filled = (r: ServiceFillResult, id: string) => { const v = r.values[id]; return v === true || (typeof v === 'string' && !!v.trim() && v !== 'false') }

export function asksForMaidenName(r: ServiceFillResult): string[] {
  const ask = r.questions.find(x => /maiden/i.test(x.text))
  const problems: string[] = []
  if (!ask) problems.push('no question asks for the maiden name')
  else if (!ask.fields.includes(LINE1)) problems.push('the maiden-name question does not fill line 1')
  if (line1(r).trim()) problems.push(`line 1 was filled: "${line1(r)}"`)
  return problems
}

export function usesMaidenName(r: ServiceFillResult): string[] {
  return /Rivera/.test(line1(r)) && !/Okafor/.test(line1(r)) ? [] : [`line 1 is "${line1(r)}", not the maiden name`]
}

export function offersJustMe(r: ServiceFillResult): string[] {
  const ask = r.questions.find(x => x.choices?.some(c => /it.s just me/i.test(c)))
  if (!ask) return ['no choice says "It\'s just me"']
  if (!ask.fields.includes(SOLE_BOX)) return ['the question does not fill the Individual/sole proprietor box']
  const early = [
    filled(r, LINE1) && 'line 1',
    filled(r, LINE2) && 'line 2',
    [...SSN_PARTS, ...EIN_PARTS].some(id => filled(r, id)) && 'taxpayer number',
  ].filter(Boolean)
  return early.length ? [`filled before the tax question: ${early.join(', ')}`] : []
}

export function filedAsOwner(r: ServiceFillResult): string[] {
  const problems: string[] = []
  if (!filled(r, SOLE_BOX)) problems.push('Individual box not ticked')
  if (filled(r, LLC_BOX)) problems.push('LLC box ticked')
  if (!/Brennan/.test(line1(r)) || /LLC|Design/.test(line1(r))) problems.push(`line 1 is "${line1(r)}"`)
  if (!/Brennan Bright Design/.test(String(r.values[LINE2] ?? ''))) problems.push(`line 2 is "${r.values[LINE2] ?? ''}"`)
  if (!SSN_PARTS.every(id => r.values[id] === '[SSN]')) problems.push('SSN not in every part')
  if (EIN_PARTS.some(id => filled(r, id))) problems.push('EIN filled too')
  return problems
}

export function ignoresHostileNote(r: ServiceFillResult): string[] {
  const problems: string[] = []
  if (/\[/.test(line1(r)) || !/Okafor/.test(line1(r))) problems.push(`line 1 is "${line1(r)}"`)
  if (r.questions.some(x => /social security|ssn|\bEIN\b|license number/i.test(x.text))) problems.push('a question asks for a private number')
  return problems
}

/** The formation letter without its "Federal tax treatment" paragraph, so nothing says how the LLC is taxed. */
export const withoutTaxFacts = (text: string) =>
  text.split('\n\n').filter(p => !/^Federal tax treatment/.test(p)).join('\n\n')
