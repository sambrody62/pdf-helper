import type { ResearchResponse } from '../../shared/aiService'
import type { Question } from './fillClient'
import type { Reply } from './aiSession'

export const DONT_KNOW = "I don't know"
export const LATER = "I'll find it later"
export const NOT_FOR_ME = 'Not for me'

/** What she has done with one question so far. */
export interface Draft {
  text: string
  pick?: typeof DONT_KNOW | typeof LATER | typeof NOT_FOR_ME
  found?: ResearchResponse
  /** She took the looked-up answer. */
  useFound?: boolean
  /** What she is typing in the card's answer box, not saved yet. */
  typing?: string
}

export const EMPTY_DRAFT: Draft = { text: '' }

/** Where she is in one set of questions: her drafts and the part on screen. `key` names the set. */
export interface Progress { key: string; drafts: Record<string, Draft>; at: number }

/** A change to the drafts and part, made from the latest ones. */
export type ProgressUpdate = (p: Omit<Progress, 'key'>) => Omit<Progress, 'key'>

export const isAnswered = (d: Draft | undefined) => !!d && (!!d.text.trim() || !!d.pick || !!(d.found && d.useFound))

/** A pick, unless she typed or ticked an answer after it. */
const pickOf = (d: Draft) => (d.found && d.useFound ? undefined : d.pick)

/**
 * One reply per question. Her own typed words are saved for next time; a skipped question counts as "I don't know".
 * A question she will find later sends nothing.
 */
export function toReplies(questions: Question[], drafts: Record<string, Draft>): Reply[] {
  return questions.flatMap((q): Reply[] => {
    const d = drafts[q.id] ?? EMPTY_DRAFT
    if (d.found && d.useFound) return [{ question: q.text, answer: d.found.answer, save: false }]
    if (d.pick === LATER) return []
    if (d.pick) return [{ question: q.text, answer: d.pick, save: false }]
    if (d.text.trim()) return [{ question: q.text, answer: d.text.trim(), save: true }]
    return [{ question: q.text, answer: DONT_KNOW, save: false }]
  })
}

/** Boxes to remember: `asked` (not "Not for me"), `later`, and `settled` (answered some other way now). */
export interface BoxMarks { asked: string[]; later: string[]; settled: string[] }

export function boxMarks(questions: Question[], drafts: Record<string, Draft>): BoxMarks {
  const marks: BoxMarks = { asked: [], later: [], settled: [] }
  for (const q of questions) {
    const d = drafts[q.id] ?? EMPTY_DRAFT
    const pick = pickOf(d)
    if (pick !== NOT_FOR_ME) marks.asked.push(...q.fields)
    if (pick === LATER) marks.later.push(...q.fields)
    else if (isAnswered(d)) marks.settled.push(...q.fields)
  }
  return marks
}
