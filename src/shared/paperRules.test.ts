import { describe, expect, it } from 'vitest'
import { MAX_PAGES, fileKind, hidePrivate, joinPageText, looksScanned, pageTexts, titleFor } from './paperRules'

describe('hidePrivate', () => {
  it('hides Social Security numbers, written any common way', () => {
    expect(hidePrivate('SSN: 123-45-6789, also 123 45 6789.')).toBe('SSN: [SSN on file], also [SSN on file].')
  })

  it('turns the service placeholder into the words she sees', () => {
    expect(hidePrivate('Social Security number: [SSN]')).toBe('Social Security number: [SSN on file]')
  })

  it('leaves dates, phone numbers and case numbers alone', () => {
    const text = 'Born 01-02-1980, call 555-123-4567, case 2025FA001234'
    expect(hidePrivate(text)).toBe(text)
  })
})

describe('joinPageText', () => {
  it('joins pdf.js text bits, breaking lines where the PDF does', () => {
    const items = [{ str: 'Case number:' }, { str: ' 12', hasEOL: true }, { str: 'Judge Lee' }, { width: 3 }]
    expect(joinPageText(items)).toBe('Case number: 12\nJudge Lee')
  })
})

describe('looksScanned', () => {
  it('is true when the pages have almost no words (a scan), false for a typed PDF', () => {
    expect(looksScanned(['', '  ', 'Page 1'])).toBe(true)
    expect(looksScanned(['This lease is between Ann Lee and Bob Smith for the home at 1 Main St.'])).toBe(false)
    expect(looksScanned([])).toBe(true)
  })

  it('treats a short typed page as words, not a scan', () => {
    expect(looksScanned(['Case number: 2025FA001234'])).toBe(false)
    expect(looksScanned(['Case number: 2025FA001234', '', '', ''])).toBe(true)
  })
})

describe('fileKind', () => {
  it('knows PDFs and pictures, and nothing else', () => {
    expect(fileKind({ type: 'application/pdf', name: 'a.pdf' })).toBe('pdf')
    expect(fileKind({ type: '', name: 'A.PDF' })).toBe('pdf')
    expect(fileKind({ type: 'image/jpeg', name: 'IMG_1.jpg' })).toBe('image')
    expect(fileKind({ type: 'text/plain', name: 'a.txt' })).toBeNull()
  })
})

describe('titleFor', () => {
  it('uses the file name without its ending', () => {
    expect(titleFor('Court order.final.pdf')).toBe('Court order.final')
    expect(titleFor('')).toBe('Paper')
  })
})

it('reads at most 8 pages as pictures', () => expect(MAX_PAGES).toBe(8))

describe('pageTexts', () => {
  it('keeps the words of each page of a typed PDF, skipping empty pages', () => {
    expect(pageTexts({ text: 'x', pages: ['one', '  ', 'three'], skippedPages: 0 }))
      .toEqual([{ page: 1, text: 'one' }, { page: 3, text: 'three' }])
  })

  it('uses the words the AI wrote out for pictures, with SSNs hidden', () => {
    const input = { images: ['A'], skippedPages: 0 }
    expect(pageTexts(input, { facts: [], pages: [{ page: 1, text: 'SSN 123-45-6789' }] }))
      .toEqual([{ page: 1, text: 'SSN [SSN on file]' }])
    expect(pageTexts(input, { facts: [] })).toEqual([])
  })
})
