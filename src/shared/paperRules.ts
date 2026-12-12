// Pure helpers for turning a paper (saved paper or form instructions) into what the AI service reads.

import type { ExtractResponse } from './aiService'

/** What a paper becomes before it goes to the AI: a typed PDF's words (all, and page by page), or pictures. */
export type DocInput =
  | { text: string; pages: string[]; skippedPages: 0 }
  | { images: string[]; skippedPages: number }

/** The service reads at most this many pages as pictures. */
export const MAX_PAGES = 8

export const SSN_ON_FILE = '[SSN on file]'

// 123-45-6789 or 123 45 6789, not part of a longer number. Phone numbers (3-3-4) and dates don't match.
const SSN = /(?<![\d-])\d{3}[- ]\d{2}[- ]\d{4}(?![\d-])/g

/** Hide Social Security numbers. Used on text before it goes to the AI, and on facts that come back. */
export function hidePrivate(text: string): string {
  return text.replace(SSN, SSN_ON_FILE).split('[SSN]').join(SSN_ON_FILE)
}

/** One page's text from pdf.js text items (bits without `str` are marked-content tags). */
export function joinPageText(items: object[]): string {
  let out = ''
  for (const item of items as { str?: string; hasEOL?: boolean }[]) {
    if (typeof item.str !== 'string') continue
    out += item.str
    if (item.hasEOL) out += '\n'
  }
  return out.trim()
}

/** True when a PDF has too few words to be typed text, so it is a scan and must be read as pictures. */
export function looksScanned(pages: string[]): boolean {
  if (pages.length === 0) return true
  const letters = pages.join('').replace(/\s/g, '').length
  return letters / pages.length < 15
}

export function fileKind(file: { type: string; name: string }): 'pdf' | 'image' | null {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return 'pdf'
  if (file.type.startsWith('image/')) return 'image'
  return null
}

export function titleFor(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').trim() || 'Paper'
}

/** Each page's words to keep for searching: a typed PDF's own words, or what the AI wrote out from the pictures. */
export function pageTexts(input: DocInput, extracted?: ExtractResponse): { page: number; text: string }[] {
  const pages = 'pages' in input
    ? input.pages.map((text, i) => ({ page: i + 1, text }))
    : (extracted?.pages ?? []).map(p => ({ page: p.page, text: hidePrivate(p.text) }))
  return pages.map(p => ({ ...p, text: p.text.trim() })).filter(p => p.text)
}
