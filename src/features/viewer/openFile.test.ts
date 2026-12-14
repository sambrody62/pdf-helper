import { describe, it, expect, vi, beforeEach } from 'vitest'

const loadPdf = vi.fn()
vi.mock('../../shared/pdfjs', () => ({ loadPdf: (b: Uint8Array) => loadPdf(b) }))

import { isPictureFile, looksLikePdf, openErrorMessage, readPdfFile, MESSAGES } from './openFile'

const enc = (s: string) => new TextEncoder().encode(s)
const pdfFile = (name = 'lease.pdf') => new File([enc('%PDF-1.7\n...')], name, { type: 'application/pdf' })

function task(result: Promise<unknown>) {
  return { promise: result, destroy: vi.fn() }
}

describe('looksLikePdf', () => {
  it('accepts bytes with the PDF header, even after junk', () => {
    expect(looksLikePdf(enc('%PDF-1.4 rest'))).toBe(true)
    expect(looksLikePdf(enc('\n\n  %PDF-1.4'))).toBe(true)
  })
  it('rejects other files', () => {
    expect(looksLikePdf(enc('PK\u0003\u0004 zip'))).toBe(false)
    expect(looksLikePdf(new Uint8Array())).toBe(false)
  })
})

describe('isPictureFile', () => {
  const file = (bytes: number[] | string) => new File([typeof bytes === 'string' ? enc(bytes) : new Uint8Array(bytes)], 'x')
  it('knows JPG, PNG, WebP and HEIC pictures by their first bytes, whatever the name', async () => {
    expect(await isPictureFile(file([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]))).toBe(true)
    expect(await isPictureFile(file([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true)
    expect(await isPictureFile(file('RIFF\u0000\u0000\u0000\u0000WEBPVP8 '))).toBe(true)
    expect(await isPictureFile(file('\u0000\u0000\u0000\u0018ftypheic'))).toBe(true)
  })
  it('says no to a PDF and to anything else', async () => {
    expect(await isPictureFile(pdfFile())).toBe(false)
    expect(await isPictureFile(file('hello there'))).toBe(false)
    expect(await isPictureFile(file([]))).toBe(false)
  })
})

describe('openErrorMessage', () => {
  it('names a password problem', () => {
    expect(openErrorMessage({ name: 'PasswordException' })).toBe(MESSAGES.password)
  })
  it('calls anything else broken', () => {
    expect(openErrorMessage({ name: 'InvalidPDFException' })).toBe(MESSAGES.broken)
    expect(openErrorMessage(new Error('x'))).toBe(MESSAGES.broken)
    expect(openErrorMessage(undefined)).toBe(MESSAGES.broken)
  })
})

describe('readPdfFile', () => {
  beforeEach(() => loadPdf.mockReset())

  it('returns name, bytes and page count for a good PDF', async () => {
    const t = task(Promise.resolve({ numPages: 4 }))
    loadPdf.mockReturnValue(t)
    const r = await readPdfFile(pdfFile())
    expect(r).toMatchObject({ ok: true, name: 'lease.pdf', pageCount: 4 })
    if (r.ok) expect(new TextDecoder().decode(r.bytes)).toContain('%PDF-')
    expect(t.destroy).toHaveBeenCalled()
  })

  it('says when the file is not a PDF without loading it', async () => {
    const r = await readPdfFile(new File([enc('hello')], 'notes.txt', { type: 'text/plain' }))
    expect(r).toEqual({ ok: false, message: MESSAGES.notPdf })
    expect(loadPdf).not.toHaveBeenCalled()
  })

  it('says when the PDF has a password', async () => {
    loadPdf.mockReturnValue(task(Promise.reject({ name: 'PasswordException' })))
    expect(await readPdfFile(pdfFile())).toEqual({ ok: false, message: MESSAGES.password })
  })

  it('says when the PDF is broken', async () => {
    loadPdf.mockReturnValue(task(Promise.reject({ name: 'InvalidPDFException' })))
    expect(await readPdfFile(pdfFile())).toEqual({ ok: false, message: MESSAGES.broken })
  })
})
