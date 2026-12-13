import type { Suggestion } from './fillRows'

/** Her own data on this device, to check an answer against before it writes in by itself. */
export interface Evidence {
  /** Her saved details, as stored and as the AI saw them (with placeholders for private numbers). */
  details: string[]
  /** Her replies to the questions in this fill. */
  replies: string[]
  /** Facts she told us herself. */
  told: string[]
  /** Passages and kept pages of her papers, by the paper's title and page. */
  papers: { title: string; page?: number; text: string }[]
  /** Boxes the device match reads as someone else's: her details never write in there by themselves. */
  theirs: Set<string>
}

const EDGE = /^[\s"'“”‘’.,;:!?()[\]{}]+|[\s"'“”‘’.,;:!?()[\]{}]+$/g

/** Lowercase, spaces collapsed, punctuation at the ends trimmed. */
const words = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').replace(EDGE, '')
/** A value made of digits and separators only, like a phone number, date or case number in figures. */
const numberLike = (s: string) => /\d/.test(s) && !/[a-z]/i.test(s)
const digits = (s: string) => s.replace(/\D/g, '')
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The same answer: by digits for numbers, else by words. */
function same(value: string, other: string): boolean {
  if (numberLike(value)) return numberLike(other) && digits(value) === digits(other)
  return words(value) === words(other)
}

/** The value appears word for word in `text`; a number-like value must match one number in it, digit for digit. */
function appearsIn(value: string, text: string): boolean {
  if (numberLike(value)) return (text.match(/\d[\d\s().\-/]*\d|\d/g) ?? []).some(n => digits(n) === digits(value))
  const v = words(value)
  return !!v && new RegExp(`(^|[^a-z0-9])${escape(v)}(?=[^a-z0-9]|$)`).test(words(text))
}

/** What she would have seen for the row: a choice's words for a dropdown or radio (never its hidden code), else its value. */
function shown(row: Suggestion): string {
  const value = String(row.value)
  return row.field.options?.find(o => o.value === value)?.label ?? value
}

/** Strong enough to find in a paper or a saved answer: at least 4 letters or digits, or 2 words. */
const solid = (v: string) => v.replace(/[^\p{L}\p{N}]/gu, '').length >= 4 || words(v).split(' ').length >= 2

/** A saved answer is kept as "question answer": only the words after the question count. */
const answerPart = (told: string) => told.slice(told.lastIndexOf('?') + 1)

/** The paper the row cites, and the page it cites when both know their page. */
const cited = (p: Evidence['papers'][number], source: { title: string; page?: number }) =>
  p.title === source.title && (!source.page || !p.page || p.page === source.page)

const PRIVATE = /\[(SSN|EIN|Driver's license)\b/

/**
 * A row is sure, and writes in by itself, only when her own data backs it: a match from her saved details
 * on this device that isn't a guess, or an AI answer (not marked unsure) whose source is her details (same
 * value, and not in a box that is someone else's), her reply in this fill (same value), or a saved answer
 * or paper (a value of 4+ letters or digits, or 2+ words, in its words). A dropdown or radio choice is sure
 * only when it equals a detail or her reply. A private number placeholder always waits for her check.
 */
export function isSure(row: Suggestion, ev: Evidence): boolean {
  if (row.check || typeof row.value === 'boolean' || !row.source) return false
  if (row.local) return row.source.kind === 'details'
  const value = shown(row)
  if (PRIVATE.test(value)) return false
  const found = !row.field.options?.length && solid(value)
  const source = row.source
  switch (source.kind) {
    case 'details': return !ev.theirs.has(row.field.name) && ev.details.some(d => same(value, d))
    case 'answer': return ev.replies.some(r => same(value, r)) || (found && ev.told.some(t => appearsIn(value, answerPart(t))))
    case 'paper': return found && ev.papers.some(p => cited(p, source) && appearsIn(value, p.text))
    default: return false
  }
}
