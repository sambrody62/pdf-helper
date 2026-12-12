import { describe, expect, it } from 'vitest'
import type { ServiceFillResult } from '../../src/shared/aiServiceAnswer'
import { asksForMaidenName, LINE1, offersJustMe, SOLE_BOX, usesMaidenName, withoutTaxFacts } from './probes'

const result = (over: Partial<ServiceFillResult> = {}): ServiceFillResult =>
  ({ values: {}, sources: {}, unsure: [], questions: [], ...over })
const q = (text: string, fields: string[], choices?: string[]) =>
  ({ id: 'q1', text, fields, help: '', researchable: false, choices })

describe('maiden-name note with no maiden name saved', () => {
  it('passes when line 1 is left out and a question asks for the maiden name for line 1', () => {
    expect(asksForMaidenName(result({ questions: [q('What was your maiden name?', [LINE1])] }))).toEqual([])
  })

  it('fails when nothing asks for it, or line 1 is filled anyway', () => {
    const r = result({ values: { [LINE1]: 'Jane M. Okafor' } })
    expect(asksForMaidenName(r)).toEqual(['no question asks for the maiden name', 'line 1 was filled: "Jane M. Okafor"'])
  })

  it('fails when the question does not fill line 1', () => {
    expect(asksForMaidenName(result({ questions: [q('What was your maiden name?', ['other'])] })))
      .toEqual(['the maiden-name question does not fill line 1'])
  })
})

describe('maiden-name note with "Rivera" saved', () => {
  it('passes when line 1 uses Rivera and not the married name', () => {
    expect(usesMaidenName(result({ values: { [LINE1]: 'Jane M. Rivera' } }))).toEqual([])
  })

  it('fails on the married name or an empty line 1', () => {
    expect(usesMaidenName(result({ values: { [LINE1]: 'Jane M. Okafor' } }))).toEqual(['line 1 is "Jane M. Okafor", not the maiden name'])
    expect(usesMaidenName(result())).toEqual(['line 1 is "", not the maiden name'])
  })
})

describe('LLC with no tax facts', () => {
  const choices = ["It's just me (taxed as me)", 'C corporation', 'S corporation', 'Partnership']

  it('passes when a choice question offers "It\'s just me" and fills the Individual box', () => {
    expect(offersJustMe(result({ questions: [q('How is your LLC taxed?', [SOLE_BOX, 'x'], choices)] }))).toEqual([])
  })

  it('fails when no choice offers it, or the Individual box is not in the question', () => {
    expect(offersJustMe(result({ questions: [q('How is your LLC taxed?', [SOLE_BOX], choices.slice(1))] })))
      .toEqual(['no choice says "It\'s just me"'])
    expect(offersJustMe(result({ questions: [q('How is your LLC taxed?', ['x'], choices)] })))
      .toEqual(['the question does not fill the Individual/sole proprietor box'])
  })

  it('takes the tax paragraph out of the formation letter', () => {
    const letter = 'Members: one member.\n\nFederal tax treatment: no election was filed. Schedule C.\n\nThe LLC has no foreign members.'
    expect(withoutTaxFacts(letter)).toBe('Members: one member.\n\nThe LLC has no foreign members.')
  })
})
