import type { FieldStatus } from '../../shared/fieldStatus'
import type { BoxItem } from './boxQuestions'
import type { AiField } from './describeFields'
import { isAnswered, type Draft } from './drafts'
import type { Question } from './fillClient'
import { toParts, type Part } from './sections'

/** What the card shows: a suggestion to check on one box, one of the AI's questions, or a question from a box. */
export type Item =
  | { kind: 'check'; name: string }
  | { kind: 'ask'; question: Question; part: number; line?: string }
  | BoxItem

/** Each round's questions get their own name, so her drafts never carry over to a new round. */
const rounds = new WeakMap<readonly Question[], string>()
let count = 0
export function roundOf(questions: readonly Question[]): string {
  if (!rounds.has(questions)) rounds.set(questions, `round-${++count}`)
  return rounds.get(questions)!
}

/** A question reopened from a Later pill gets an id of its own, so its draft never mixes with this round's. */
let reopened = 0
export const reopen = (q: Question): Question => ({ ...q, id: `later-${++reopened}-${q.id}` })

/** Boxes with a suggestion waiting for her check, in the form's order. */
export function checksOf(status: Record<string, FieldStatus>, order: readonly string[]): string[] {
  const at = (n: string) => { const i = order.indexOf(n); return i < 0 ? order.length : i }
  return Object.keys(status).filter(n => status[n].kind === 'review').sort((a, b) => at(a) - at(b))
}

const plural = (n: number) => (n === 1 ? '1 question' : `${n} questions`)

/** "Part 1 of 3 · About you · 1 question", from the questions she has seen so far; none for a single part. */
function lineOf(parts: Part[], i: number): string | undefined {
  if (parts.length < 2) return undefined
  const p = parts[i]
  return [`Part ${i + 1} of ${parts.length}`, p.title, plural(p.questions.length)].filter(Boolean).join(' · ')
}

/** The questions not answered yet, in reading order, each with its part. */
export function openAsks(questions: Question[], fields: AiField[], drafts: Record<string, Draft>): Extract<Item, { kind: 'ask' }>[] {
  const parts = toParts(questions, fields)
  return parts.flatMap((p, i) => p.questions
    .filter(q => !isAnswered(drafts[q.id]))
    .map(question => ({ kind: 'ask' as const, question, part: i, line: lineOf(parts, i) })))
}

/** The box a card is about: the question's first box, or the box the check or box question is on. */
export const boxOf = (item: Item | null): string | null =>
  !item ? null : item.kind === 'ask' ? item.question.fields[0] ?? null : item.name

const words = (v: unknown) => (typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v ?? '').trim())

/**
 * A question whose boxes she has all typed on the paper herself counts as answered with her words there, so the
 * card never asks it again and the AI gets what the paper says.
 */
export function paperAnswers(questions: Question[], drafts: Record<string, Draft>, status: Record<string, FieldStatus>,
  values: Record<string, unknown>): Record<string, Draft> {
  const out = { ...drafts }
  for (const q of questions) {
    if (isAnswered(drafts[q.id]) || !q.fields.length || !q.fields.every(f => status[f]?.kind === 'typed')) continue
    out[q.id] = { text: q.fields.map(f => words(values[f])).filter(Boolean).join(', ') }
  }
  return out
}
