// Tidy words found near a form box into a plain label.

const LEADERS = /(?:\s*\.){3,}/g
const LINE_NO = /^(\d{1,2}[a-z]?\.?|\d{1,2}\([a-z]\)|\([a-z0-9]{1,2}\)|[a-z][.)])$/i
const MAX = 140

/** Drop blank runs, dot leaders and loose marks at the ends ("Phone (" → "Phone", "Name:" → "Name"). */
export function clean(s: string): string {
  return s
    .replace(/_{2,}/g, ' ')
    .replace(LEADERS, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\(\s/g, '(')
    .replace(/\s([),.])/g, '$1')
    .replace(/^[\s)\]:;,\-–—$*•]+/, '')
    .replace(/[\s([:;,\-–—$*]+$/, '')
    .trim()
}

/** A line or item number like "5", "3(a)", "(b)", "a." or "12c". */
export const isLineNo = (s: string) => LINE_NO.test(s.trim())

/** Has a word (two letters in a row) and is more than an item number. */
export const meaningful = (s: string) => /\p{L}\.?\p{L}/u.test(s) && !isLineNo(s)

/** The first sentence of a long passage, without a long aside in brackets, cut to a sensible length. */
export function firstSentence(s: string): string {
  let out = s
  if (out.length > 60) {
    const stop = [...out.matchAll(/[.?!](?=\s+[A-Z(])/g)].find(m => m.index >= 6)
    if (stop) out = out.slice(0, stop.index + 1)
  }
  const aside = out.indexOf(' (')
  if (out.length > 60 && aside >= 6 && out.endsWith(')')) out = out.slice(0, aside)
  return out.length > MAX ? `${out.slice(0, MAX - 1).trimEnd()}…` : out
}

/**
 * A passage cut to its first sentence, with a trailing item number put in front
 * ("Add the amounts. Enter here 3" → "3 Add the amounts."). A leading "(a)" that
 * repeats the number's letter is dropped.
 */
export function tidyPassage(s: string): string {
  const words = s.split(' ')
  const last = words[words.length - 1]
  if (words.length < 2 || !isLineNo(last)) return firstSentence(s)
  let rest = words.slice(0, -1)
  const bare = (w: string) => w.replace(/[().]/g, '').toLowerCase()
  const letter = last.match(/([a-z])\)?\.?$/i)?.[1]?.toLowerCase()
  const lead = bare(rest[0])
  if (rest.length > 2 && bare(rest[0] + rest[1]) === bare(last)) rest = rest.slice(2)
  else if (lead === bare(last) || (letter && lead === letter)) rest = rest.slice(1)
  return `${last} ${firstSentence(rest.join(' '))}`
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** The same words, ignoring case, spaces and marks. */
export const sameWords = (a: string, b: string) => norm(a) === norm(b)

/** The last part of a field's inside name as words ("Page1[0].Employer_Name[0]" → "Employer Name"). */
function nameWords(name: string): string {
  const last = name.replace(/\[\d+\]/g, '').split('.').pop() ?? ''
  return last
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_\s]+/g, ' ')
    .replace(/\s\d+$/, '')
    .trim()
}

const CODE_WORD = /^(text|textfield|filltext|field|checkbox|check|box|cb|button|radio|group|untitled|undefined|topmostsubform|page)$/i

/** A field's inside name as words when people could read it; else undefined ("TextField12" is not readable). */
export function readableName(name: string | undefined): string | undefined {
  if (!name) return undefined
  const words = nameWords(name)
  const parts = words.split(' ')
  if (!/\p{L}{3,}/u.test(words) || parts.some(p => /^\p{L}+\d+$/u.test(p) || CODE_WORD.test(p))) return undefined
  return words
}

/**
 * A tooltip worth reading: written by the form's maker, or `auto` when it only repeats
 * the inside name (Acrobat copies the name it guessed, so the page's own words come first).
 */
export function readTip(tip: string | undefined, name: string | undefined): { words: string; auto: boolean } | undefined {
  const words = clean(tip ?? '')
  if (!meaningful(words) || /^(undefined|null)$/i.test(words)) return undefined
  const auto = !!name && (norm(words) === norm(name) || norm(words) === norm(nameWords(name)))
  return { words, auto }
}
