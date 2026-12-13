import type { Suggestion } from './fillRows'

/** Her own data on this device, to check an answer against before it writes in by itself. */
export interface Evidence {
  /** Her saved details, as stored and as the AI saw them (with placeholders for private numbers). */
  details: string[]
  /** Her replies to the questions in this fill. */
  replies: string[]
  /** Facts she told us herself. */
  told: string[]
  /** Passages and kept pages of her papers, by the paper's title. */
  papers: { title: string; text: string }[]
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

/** What she would have seen for the row: its value, and for a dropdown also the choice's words. */
function shown(row: Suggestion): string[] {
  const value = String(row.value)
  const label = row.field.options?.find(o => o.value === value)?.label
  return label ? [value, label] : [value]
}

/**
 * A row is sure, and writes in by itself, only when her own data backs it: a match from her saved details
 * on this device that isn't a guess, or an AI answer (not marked unsure) whose source is her details (same
 * value), her reply (same value) or a paper (the value appears in that paper's words). Anything else waits for her check.
 */
export function isSure(row: Suggestion, ev: Evidence): boolean {
  if (row.check || typeof row.value === 'boolean' || !row.source) return false
  if (row.local) return row.source.kind === 'details'
  const values = shown(row)
  const source = row.source
  switch (source.kind) {
    case 'details': return values.some(v => ev.details.some(d => same(v, d)))
    case 'answer': return values.some(v => ev.replies.some(r => same(v, r)) || ev.told.some(t => appearsIn(v, t)))
    case 'paper': return values.some(v => ev.papers.some(p => p.title === source.title && appearsIn(v, p.text)))
    default: return false
  }
}
