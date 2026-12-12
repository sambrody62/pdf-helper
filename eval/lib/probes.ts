// Checks for how the service prompt follows typed notes and asks about a one-owner LLC.
// Each check returns the problems it found; an empty list is a pass.
import type { ServiceFillResult } from '../../src/shared/aiServiceAnswer'

const W9 = 'topmostSubform[0].Page1[0].'
/** IRS W-9 line 1: name as shown on the tax return. */
export const LINE1 = `${W9}f1_01[0]`
/** IRS W-9 line 3a: Individual/sole proprietor. */
export const SOLE_BOX = `${W9}Boxes3a-b_ReadOrder[0].c1_1[0]`

const line1 = (r: ServiceFillResult) => String(r.values[LINE1] ?? '')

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
  return ask.fields.includes(SOLE_BOX) ? [] : ['the question does not fill the Individual/sole proprietor box']
}

/** The formation letter without its "Federal tax treatment" paragraph, so nothing says how the LLC is taxed. */
export const withoutTaxFacts = (text: string) =>
  text.split('\n\n').filter(p => !/^Federal tax treatment/.test(p)).join('\n\n')
