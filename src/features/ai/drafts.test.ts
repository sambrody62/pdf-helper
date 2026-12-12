import { describe, it, expect } from 'vitest'
import { DONT_KNOW, LATER, NOT_FOR_ME, boxMarks, isAnswered, toReplies, type Draft } from './drafts'
import type { Question } from './fillClient'

const q = (id: string, fields: string[]): Question => ({ id, text: `Q ${id}?`, fields, help: '', researchable: false })
const questions = [q('a', ['a1', 'a2']), q('b', ['b1']), q('c', ['c1']), q('d', ['d1']), q('e', ['e1'])]
const drafts: Record<string, Draft> = {
  a: { text: 'Mercer' },
  b: { text: '', pick: LATER },
  c: { text: '', pick: NOT_FOR_ME },
  d: { text: '', pick: DONT_KNOW },
}

describe('drafts', () => {
  it('uses plain words for the choices', () => {
    expect([DONT_KNOW, LATER, NOT_FOR_ME]).toEqual(["I don't know", "I'll find it later", 'Not for me'])
  })

  it('counts "I\'ll find it later" as dealt with', () => {
    expect(isAnswered({ text: '', pick: LATER })).toBe(true)
  })

  it('sends "I don\'t know" and "Not for me" as answers, and nothing for a question left for later', () => {
    expect(toReplies(questions, drafts)).toEqual([
      { question: 'Q a?', answer: 'Mercer', save: true },
      { question: 'Q c?', answer: NOT_FOR_ME, save: false },
      { question: 'Q d?', answer: DONT_KNOW, save: false },
      { question: 'Q e?', answer: DONT_KNOW, save: false },
    ])
  })

  it('marks every box asked about except "Not for me" ones, and which are for later', () => {
    expect(boxMarks(questions, drafts)).toEqual({
      asked: ['a1', 'a2', 'b1', 'd1', 'e1'],
      later: ['b1'],
      settled: ['a1', 'a2', 'c1', 'd1'],
    })
  })
})
