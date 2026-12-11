import type { ResearchResponse } from '../../shared/aiService'
import type { Question } from './fillClient'
import type { Reply } from './useAiFill'

export const DONT_KNOW = "I don't know"
export const NOT_APPLY = "Doesn't apply"

/** What she has done with one question so far. */
export interface Draft {
  text: string
  pick?: typeof DONT_KNOW | typeof NOT_APPLY
  found?: ResearchResponse
  /** She ticked the looked-up answer. It starts unticked. */
  useFound?: boolean
}

export const EMPTY_DRAFT: Draft = { text: '' }

export const isAnswered = (d: Draft | undefined) => !!d && (!!d.text.trim() || !!d.pick || !!(d.found && d.useFound))

/** One reply per question. Her own typed words are saved for next time; a skipped question counts as "I don't know". */
export function toReplies(questions: Question[], drafts: Record<string, Draft>): Reply[] {
  return questions.map(q => {
    const d = drafts[q.id] ?? EMPTY_DRAFT
    if (d.pick) return { question: q.text, answer: d.pick, save: false }
    if (d.text.trim()) return { question: q.text, answer: d.text.trim(), save: true }
    if (d.found && d.useFound) return { question: q.text, answer: d.found.answer, save: false }
    return { question: q.text, answer: DONT_KNOW, save: false }
  })
}
